import AppKit
import JavaScriptCore

// Limit draft and conversation matching to supported desktop clients.
private let clients: Set<String> = [
  "com.openai.chat", "com.openai.codex", "com.anthropic.claudefordesktop",
  "com.google.GeminiMacOS", "ai.perplexity.mac",
]

private func attribute(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
  var value: CFTypeRef?
  AXUIElementCopyAttributeValue(element, name as CFString, &value)
  return value
}

// Read only message groups in the focused window, never the session list or other editors.
private func conversation(_ pid: pid_t) -> [[String: Any]] {
  let app = AXUIElementCreateApplication(pid)
  AXUIElementSetMessagingTimeout(app, 0.18)
  guard let window = attribute(app, kAXFocusedWindowAttribute),
    CFGetTypeID(window) == AXUIElementGetTypeID()
  else { return [] }
  var turns = [[String: Any]]()
  func children(_ node: AXUIElement) -> [AXUIElement] {
    attribute(node, kAXChildrenAttribute) as? [AXUIElement] ?? []
  }
  func role(_ node: AXUIElement) -> String {
    attribute(node, kAXRoleAttribute) as? String ?? ""
  }
  func label(_ node: AXUIElement) -> String {
    (attribute(node, kAXDescriptionAttribute) as? String ?? attribute(node, kAXTitleAttribute)
      as? String ?? "").lowercased()
  }
  let skip = [
    "AXButton", "AXPopUpButton", "AXMenu", "AXToolbar", "AXTextArea", "AXTextField",
    "AXSearchField", "AXCheckBox", "AXImage", "AXMenuBar", "AXSheet", "AXDialog",
  ]
  func collect(_ node: AXUIElement, _ parts: inout [String], _ weight: inout Double) {
    let kind = role(node)
    if skip.contains(kind)
      || ["sidebar", "navigation", "notifications", "chat history"].contains(label(node))
    {
      return
    }
    if kind == "AXHeading" {
      let heading = label(node)
      if heading.hasPrefix("you said") {
        weight = 1
        return
      }
      if heading.hasPrefix("claude responded") || heading.hasPrefix("chatgpt said") { return }
    }
    if kind == "AXStaticText" {
      if let text = attribute(node, kAXValueAttribute) as? String, !text.isEmpty {
        parts.append(text)
      }
      return
    }
    for child in children(node) { collect(child, &parts, &weight) }
  }
  // Some clients identify turns only by their message action bar. Bubble that marker
  // up to the closest group with preceding content, never to the whole window.
  @discardableResult
  func visit(_ node: AXUIElement, transcript: Bool) -> Bool {
    let kind = role(node)
    if kind == "AXButton" {
      return ["copy message", "copy response", "copy answer"].contains(label(node))
    }
    if skip.contains(kind) || kind == "AXStaticText" || kind == "AXLink" || kind == "AXHeading" {
      return false
    }
    let name = label(node)
    if ["sidebar", "navigation", "history", "chat history", "notifications"].contains(name) {
      return false
    }
    let subrole = attribute(node, kAXSubroleAttribute) as? String ?? ""
    if ["AXLandmarkNavigation", "AXLandmarkSearch", "AXLandmarkComplementary", "AXDialog"].contains(
      subrole)
    {
      return false
    }
    let classes = attribute(node, "AXDOMClassList") as? [String] ?? []
    if classes.contains("turn-action-controls") { return true }
    let user =
      ["user message", "your message", "you said"].contains(name)
      || classes.contains("bg-user-message") || classes.contains("user-message")
    let assistant =
      ["assistant message", "chatgpt said", "claude responded", "model response"].contains(name)
      || classes.contains("font-claude-response") || classes.contains("assistant-message")
    let numbered = name.hasPrefix("message ") && Int(name.dropFirst(8)) != nil
    if user || assistant || numbered
      || (transcript && (kind == "AXRow" || subrole == "AXDocumentArticle"))
    {
      var parts = [String]()
      var weight = user ? 1.0 : 0.65
      collect(node, &parts, &weight)
      if !parts.isEmpty { turns.append(["text": parts.joined(separator: " "), "weight": weight]) }
      return false
    }
    let inside =
      transcript || ["chat messages", "conversation", "messages", "chat transcript"].contains(name)
      || subrole == "AXApplicationLog"
    let elements = children(node)
    var pendingAction = false
    var start = 0
    for (i, child) in elements.enumerated() {
      let before = turns.count
      let action = visit(child, transcript: inside)
      if turns.count != before {
        start = i + 1
        pendingAction = false
        continue
      }
      guard action else { continue }
      pendingAction = true
      guard i > start, kind == "AXGroup" || kind == "AXRow" || inside else { continue }
      var parts = [String]()
      var weight = 0.65
      for sibling in elements[start..<i] { collect(sibling, &parts, &weight) }
      if !parts.isEmpty {
        turns.append(["text": parts.joined(separator: " "), "weight": weight])
        pendingAction = false
        start = i + 1
      }
    }
    return pendingAction && elements.count <= 4 && start == 0
  }
  visit(window as! AXUIElement, transcript: false)
  return turns
}

private func draft(_ pid: pid_t) -> String {
  let app = AXUIElementCreateApplication(pid)
  AXUIElementSetMessagingTimeout(app, 0.18)
  guard let focus = attribute(app, kAXFocusedUIElementAttribute),
    CFGetTypeID(focus) == AXUIElementGetTypeID()
  else { return "" }
  let field = focus as! AXUIElement
  let role = attribute(field, kAXRoleAttribute) as? String
  guard role == kAXTextAreaRole || role == kAXTextFieldRole,
    attribute(field, kAXSubroleAttribute) as? String != kAXSecureTextFieldSubrole
  else { return "" }
  let label = [
    kAXPlaceholderValueAttribute, kAXDescriptionAttribute, kAXTitleAttribute,
    kAXIdentifierAttribute,
  ]
  .compactMap { attribute(field, $0) as? String }.joined(separator: " ").lowercased()
  guard
    !["search", "password", "rename", "instructions", "filter", "find in", "api key", "email"]
      .contains(where: label.contains)
  else { return "" }
  let chat = [
    "message", "ask", "prompt", "composer", "reply", "chat input", "how can i help",
    "what can i help", "do anything", "what should we", "talk to", "describe a task",
  ]
  guard
    chat.contains(where: label.contains)
      || (role == kAXTextAreaRole && label.trimmingCharacters(in: .whitespaces).isEmpty)
  else { return "" }
  return attribute(field, kAXValueAttribute) as? String ?? ""
}

final class DesktopSuggestions {
  private let queue = DispatchQueue(label: "Cuebit.desktop", qos: .utility)
  private var matcher: JSValue?
  private var timer: Timer?
  private var pending = false
  private var generation = 0
  private var activePID: pid_t?
  private weak var dock: Dock?
  private var lastSync = Date.distantPast

  func index(_ prompts: [Prompt]) {
    generation += 1
    lastSync = Date()
    queue.async { [self] in
      guard !prompts.isEmpty,
        let url = Bundle.main.url(forResource: "matcher", withExtension: "js"),
        let source = try? String(contentsOf: url, encoding: .utf8),
        let rankingURL = Bundle.main.url(forResource: "relevance", withExtension: "js"),
        let ranking = try? String(contentsOf: rankingURL, encoding: .utf8),
        let js = JSContext()
      else {
        matcher = nil
        return
      }
      let docs: [[String: Any]] = prompts.map { p in
        ["id": p.id, "title": p.title, "messages": p.messages.map { ["content": $0.content] }]
      }
      matcher = js.evaluateScript(
        source + "\n" + ranking + """

          (prompts => {
            const index = CueMatch.index(prompts);
            return {
              draft: text => CueMatch.rank(index, CueMatch.words(text.slice(-1800)).slice(-64)),
              rank: turns => Object.fromEntries(rankDiscussion(prompts, discussionTerms(turns)))
            };
          })
          """)?.call(withArguments: [docs])
    }
  }

  func ranking(for target: NSRunningApplication?) async -> ([String: Double], String) {
    guard let dock, dock.enabled else {
      return ([:], "Enable Desktop suggestions to rank this chat.")
    }
    guard AXIsProcessTrusted() else { return ([:], "Allow Accessibility to rank this chat.") }
    guard let target, clients.contains(target.bundleIdentifier ?? ""), !target.isTerminated
    else { return ([:], "Open Cuebit from a supported AI chat. Showing recent prompts.") }
    let pid = target.processIdentifier
    let name = target.localizedName ?? "Chat"
    return await withCheckedContinuation { continuation in
      queue.async(
        execute: DispatchWorkItem { [self] in
          let result: ([String: Double], String) = autoreleasepool {
            guard target.isActive else { return ([:], "Reopen Cuebit from the active chat.") }
            guard let matcher else { return ([:], "No prompt index available.") }
            AXUIElementSetAttributeValue(
              AXUIElementCreateApplication(pid),
              "AXManualAccessibility" as CFString, kCFBooleanTrue)
            var turns = conversation(pid)
            let count = turns.count
            let text = draft(pid).trimmingCharacters(in: .whitespacesAndNewlines)
            if !text.isEmpty { turns.append(["text": text, "weight": 1.4]) }
            guard !turns.isEmpty else {
              return ([:], "\(name) · No readable chat. Showing recent prompts.")
            }
            let scores =
              matcher.invokeMethod("rank", withArguments: [turns])?.toDictionary()
              as? [String: Double] ?? [:]
            let source =
              count == 0 ? "Draft only" : "\(count) accessible message\(count == 1 ? "" : "s")"
            let fallback =
              scores.values.contains(where: { $0 > 0 }) ? "" : " · No matches, showing recent"
            return (scores, "\(name) · \(source)\(fallback)")
          }
          continuation.resume(returning: result)
        })
    }
  }

  func configure(_ owner: Dock) {
    dock = owner
    timer?.invalidate()
    timer = nil
    generation += 1
    activePID = nil
    owner.mark([])
    guard owner.enabled else {
      queue.async { self.matcher = nil }
      return
    }
    if !owner.items.isEmpty { index(owner.items) }
    timer = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { [weak self] _ in
      self?.tick()
    }
    timer?.tolerance = 0.1
  }

  private func tick() {
    guard let dock, !dock.pop.isVisible else { return }
    guard let app = NSWorkspace.shared.frontmostApplication,
      clients.contains(app.bundleIdentifier ?? ""), !dock.key.isEmpty, AXIsProcessTrusted()
    else {
      activePID = nil
      dock.mark([])
      return
    }
    let pid = app.processIdentifier
    if activePID != pid {
      activePID = pid
      dock.mark([])
      queue.async {
        // Chromium-based desktop apps expose their editor after accessibility is activated.
        AXUIElementSetAttributeValue(
          AXUIElementCreateApplication(pid),
          "AXManualAccessibility" as CFString, kCFBooleanTrue)
      }
    }
    if Date().timeIntervalSince(lastSync) > 120 {
      lastSync = Date()
      dock.refresh()
    }
    guard !pending, !dock.items.isEmpty else { return }
    pending = true
    let current = generation
    queue.async { [self] in
      let ids = autoreleasepool { () -> [String] in
        guard let matcher, NSWorkspace.shared.frontmostApplication?.processIdentifier == pid else {
          return []
        }
        let text = draft(pid)
        guard !text.isEmpty else { return [] }
        return matcher.invokeMethod("draft", withArguments: [text])?.toArray() as? [String] ?? []
      }
      DispatchQueue.main.async { [self] in
        pending = false
        guard current == generation, !dock.pop.isVisible,
          NSWorkspace.shared.frontmostApplication?.processIdentifier == pid
        else { return }
        dock.mark(ids)
      }
    }
  }
}
