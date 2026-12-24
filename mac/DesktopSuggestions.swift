import AppKit
import JavaScriptCore

// Only the focused editor of a supported, frontmost desktop client is eligible.
private let clients: Set<String> = [
  "com.openai.chat", "com.openai.codex", "com.anthropic.claudefordesktop",
  "com.google.GeminiMacOS", "ai.perplexity.mac"
]

private func draft(_ pid: pid_t) -> String {
  let app = AXUIElementCreateApplication(pid)
  AXUIElementSetMessagingTimeout(app, 0.18)
  func attribute(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
    var value: CFTypeRef?
    AXUIElementCopyAttributeValue(element, name as CFString, &value)
    return value
  }
  guard let focus = attribute(app, kAXFocusedUIElementAttribute),
    CFGetTypeID(focus) == AXUIElementGetTypeID() else { return "" }
  let field = focus as! AXUIElement
  let role = attribute(field, kAXRoleAttribute) as? String
  guard role == kAXTextAreaRole || role == kAXTextFieldRole,
    attribute(field, kAXSubroleAttribute) as? String != kAXSecureTextFieldSubrole else { return "" }
  let label = [kAXPlaceholderValueAttribute, kAXDescriptionAttribute, kAXTitleAttribute, kAXIdentifierAttribute]
    .compactMap { attribute(field, $0) as? String }.joined(separator: " ").lowercased()
  guard !["search", "password", "rename", "instructions", "filter", "find in", "api key", "email"]
    .contains(where: label.contains) else { return "" }
  let chat = ["message", "ask", "prompt", "composer", "reply", "chat input", "how can i help",
              "what can i help", "do anything", "what should we", "talk to", "describe a task"]
  guard chat.contains(where: label.contains) || (role == kAXTextAreaRole && label.trimmingCharacters(in: .whitespaces).isEmpty)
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
        let js = JSContext() else { matcher = nil; return }
      let docs: [[String: Any]] = prompts.map { p in
        ["id": p.id, "title": p.title, "messages": p.messages.map { ["content": $0.content] }]
      }
      matcher = js.evaluateScript(source + """

        (prompts => {
          const index = CueMatch.index(prompts);
          return text => CueMatch.rank(index, CueMatch.words(text.slice(-1800)).slice(-64));
        })
        """)?.call(withArguments: [docs])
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
        AXUIElementSetAttributeValue(AXUIElementCreateApplication(pid),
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
        guard let matcher, NSWorkspace.shared.frontmostApplication?.processIdentifier == pid else { return [] }
        let text = draft(pid)
        guard !text.isEmpty else { return [] }
        return matcher.call(withArguments: [text])?.toArray() as? [String] ?? []
      }
      DispatchQueue.main.async { [self] in
        pending = false
        guard current == generation, !dock.pop.isVisible,
          NSWorkspace.shared.frontmostApplication?.processIdentifier == pid else { return }
        dock.mark(ids)
      }
    }
  }
}
