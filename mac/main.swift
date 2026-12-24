import AppKit
import Carbon
import SwiftUI

struct Message: Decodable {
  let role: String
  let content: String
}
struct Prompt: Decodable, Identifiable {
  let id: String
  let title: String
  let messages: [Message]
  let favorite: Bool?
  let uses: [Double]
  let updated: Double
  let lib: String?
  var text: String {
    messages.map { (messages.count > 1 ? $0.role + ": " : "") + $0.content }.joined(
      separator: "\n\n")
  }
  var keys: [String] {
    var keys = [String]()
    for m in text.matches(of: try! Regex("\\{\\{[^{}\\n]+\\}\\}")) {
      let k = String(text[m.range].dropFirst(2).dropLast(2))
      if !keys.contains(k) { keys.append(k) }
    }
    return keys
  }
}
struct Group: Decodable, Identifiable {
  let id: String
  let name: String
}
struct Library: Decodable {
  let prompts: [Prompt]
  let meta: [String: [Group]]?
}
let base = "https://cuebit.iamjohncarter.workers.dev/"
func clipboard(_ text: String) {
  let paste = NSPasteboard.general
  paste.clearContents()
  paste.setString(text, forType: .string)
}
final class QuickWindow: NSPanel {
  override var canBecomeKey: Bool { true }
  override func resignKey() {
    super.resignKey()
    orderOut(nil)
  }
}
class Dock: NSObject, NSApplicationDelegate, ObservableObject {
  let pop = QuickWindow(
    contentRect: .zero, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered,
    defer: false)
  var credentials: URL!
  var item: NSStatusItem!
  var target: NSRunningApplication?
  var key = ""
  var hot: EventHotKeyRef?
  @Published var items = [Prompt]()
  @Published var groups = [Group]()
  @Published var status = "Opening…"
  let suggestions = DesktopSuggestions()
  @Published var matches: [String] = []
  @Published var enabled = UserDefaults.standard.bool(forKey: "desktopSuggestions")
  private var pulse: Timer?
  private var syncing = false

  private func showIdleCube() {
    let icon = NSImage(systemSymbolName: "cube.fill", accessibilityDescription: "Cuebit")?
      .withSymbolConfiguration(.init(pointSize: 14, weight: .regular))
    icon?.isTemplate = true
    item.button?.image = icon
    item.button?.toolTip = "Cuebit (⌃⌥P)"
  }

  func mark(_ ids: [String]) {
    guard ids != matches else { return }
    matches = ids
    pulse?.invalidate()
    pulse = nil
    guard let button = item.button else { return }
    if ids.isEmpty {
      showIdleCube()
      return
    }
    let label = ids.count == 1 ? "1 matching prompt in Cuebit" : "\(ids.count) matching prompts in Cuebit"
    button.toolTip = label + " (⌃⌥P)"
    let symbol = NSImage(systemSymbolName: "cube.fill", accessibilityDescription: label)!
    func glow(_ strength: CGFloat) {
      let icon = NSImage(size: NSSize(width: 22, height: 22), flipped: false) { _ in
        let tint = NSColor(red: 0.68 + 0.19 * strength, green: 0.52 + 0.24 * strength, blue: 1, alpha: 1)
        let shadow = NSShadow()
        shadow.shadowColor = NSColor.systemPurple.withAlphaComponent(0.5 + 0.5 * strength)
        shadow.shadowBlurRadius = 2 + 4 * strength
        shadow.shadowOffset = .zero
        NSGraphicsContext.saveGraphicsState()
        shadow.set()
        let side = 15 + 3 * strength
        let rect = NSRect(x: 11-side/2, y: 11-side/2, width: side, height: side)
        symbol.draw(in: rect)
        NSGraphicsContext.restoreGraphicsState()
        tint.setFill()
        rect.fill(using: .sourceAtop)
        return true
      }
      icon.accessibilityDescription = label
      button.image = icon
    }
    glow(1)
    guard !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion else { return }
    let start = Date()
    pulse = Timer.scheduledTimer(withTimeInterval: 1.0/24, repeats: true) { timer in
      let elapsed = Date().timeIntervalSince(start)
      if elapsed >= 4.2 { timer.invalidate(); glow(1); return }
      glow(0.5 + 0.5 * cos(2 * .pi * elapsed / 1.4))
    }
  }

  func requestAccessibility() {
    let options = [kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true]
    _ = AXIsProcessTrustedWithOptions(options as CFDictionary)
  }

  func desktopSettings() {
    pop.orderOut(nil)
    let alert = NSAlert()
    alert.messageText = "Desktop prompt suggestions"
    alert.informativeText = """
      When you type in ChatGPT, Claude, Gemini or Perplexity, a purple cube pulses in the menu bar if a saved prompt matches. Open Cuebit to see suggestions first.

      This requires macOS Accessibility access. Cuebit checks the focused chat editor in those apps. Some apps expose an unlabeled multiline field, so other editors in those apps may also match. Matching happens on this Mac. Cuebit never saves or sends your drafts. Only your library and prompt usage sync.

      Choose Relevance to rank prompts locally using messages exposed by the active chat window. Cuebit never saves or uploads the conversation. Turn suggestions off here at any time.
      """
    alert.addButton(withTitle: enabled ? "Turn Off" : "Turn On")
    alert.addButton(withTitle: "Cancel")
    if enabled && !AXIsProcessTrusted() { alert.addButton(withTitle: "Open Accessibility Settings") }
    NSApp.activate(ignoringOtherApps: true)
    let choice = alert.runModal()
    if choice == .alertFirstButtonReturn {
      enabled.toggle()
      UserDefaults.standard.set(enabled, forKey: "desktopSuggestions")
      suggestions.configure(self)
    }
    if choice == .alertFirstButtonReturn && enabled && !AXIsProcessTrusted() {
      requestAccessibility()
    } else if choice == .alertThirdButtonReturn {
      NSWorkspace.shared.open(URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")!)
    }
  }

  func applicationDidFinishLaunching(_ note: Notification) {
    do {
      let fm = FileManager.default
      let dir = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("PromptDock") // Keep the installed pairing.
      try fm.createDirectory(
        at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
      credentials = dir.appendingPathComponent("cloud-key")
      key = (try? String(contentsOf: credentials, encoding: .utf8)) ?? ""
    } catch {
      NSAlert(error: error).runModal()
      NSApp.terminate(nil)
      return
    }
    item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    showIdleCube()
    item.button?.target = self
    item.button?.action = #selector(toggle)
    suggestions.configure(self)
    if enabled && !AXIsProcessTrusted() { requestAccessibility() }
    pop.level = .popUpMenu
    pop.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
    pop.isOpaque = false
    pop.backgroundColor = .clear
    pop.hasShadow = true
    pop.isReleasedWhenClosed = false
    pop.title = "Cuebit"
    pop.appearance = NSAppearance(named: .darkAqua)
    var event = EventTypeSpec(
      eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
    InstallEventHandler(
      GetApplicationEventTarget(),
      { _, _, context in
        if let context = context {
          Unmanaged<Dock>.fromOpaque(context).takeUnretainedValue().toggle()
        }
        return noErr
      }, 1, &event, Unmanaged.passUnretained(self).toOpaque(), nil)
    RegisterEventHotKey(
      UInt32(kVK_ANSI_P), UInt32(controlKey | optionKey), EventHotKeyID(signature: 12345, id: 1),
      GetApplicationEventTarget(), 0, &hot)
  }
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool
  {
    open()
    return true
  }

  @objc func toggle() {
    if pop.isVisible {
      pop.orderOut(nil)
      return
    }
    let front = NSWorkspace.shared.frontmostApplication
    if front?.processIdentifier != ProcessInfo.processInfo.processIdentifier { target = front }
    guard
      let screen = NSScreen.screens.first(where: { $0.frame.contains(NSEvent.mouseLocation) })
        ?? NSScreen.main
    else { return }
    let safe = screen.visibleFrame.insetBy(dx: 8, dy: 8)
    let width = min(410, safe.width)
    let height = min(565, safe.height)
    let anchor = item.button?.window?.frame.midX ?? safe.midX
    let x = min(max(anchor - width / 2, safe.minX), safe.maxX - width)
    let y = min(safe.maxY, screen.frame.maxY - NSStatusBar.system.thickness - 8) - height
    let frame = NSRect(x: x, y: max(safe.minY, y), width: width, height: height)
    pop.contentViewController = NSHostingController(
      rootView: Panel(dock: self).frame(width: width, height: height).background(
        Color(red: 0.142, green: 0.142, blue: 0.15), in: RoundedRectangle(cornerRadius: 20)
      ).overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(.separator)).tint(graphite).environment(\.colorScheme, .dark))
    pop.setFrame(frame, display: true)
    pop.makeKeyAndOrderFront(nil)
    refresh()
  }
  func refresh() {
    guard !syncing else { return }
    guard !key.isEmpty else {
      status = "Pair this Mac in Cuebit Settings."
      return
    }
    syncing = true
    status = "Syncing…"
    Task { @MainActor in
      defer { syncing = false }
      do {
        let (data, res) = try await URLSession.shared.data(for: request("library"))
        guard (res as? HTTPURLResponse)?.statusCode == 200 else {
          items = []
          groups = []
          suggestions.index([])
          mark([])
          status = "Pair this Mac again in Cuebit Settings."
          return
        }
        let db = try JSONDecoder().decode(Library.self, from: data)
        items = db.prompts.sorted { ($0.uses.last ?? $0.updated) > ($1.uses.last ?? $1.updated) }
        if enabled {
          suggestions.index(items)
          mark(matches.filter { id in items.contains { $0.id == id } })
        }
        groups = db.meta?["Libraries"] ?? []
        status = "Your library is empty"
      } catch {
        items = []
        groups = []
        suggestions.index([])
        mark([])
        status = "Cannot sync. Check your connection."
      }
    }
  }
  func pair() {
    guard let token = NSPasteboard.general.string(forType: .string), token.count == 72,
      token.allSatisfy({ $0.isHexDigit || $0 == "-" })
    else {
      status = "Copy the Mac key from Settings first."
      return
    }
    status = "Connecting…"
    Task { @MainActor in
      do {
        var r = request("library")
        r.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
        let (_, res) = try await URLSession.shared.data(for: r)
        guard (res as? HTTPURLResponse)?.statusCode == 200 else {
          status = "Invalid pairing key."
          return
        }
        try token.write(to: credentials, atomically: true, encoding: .utf8)
        key = token
        refresh()
      } catch { status = "Pairing failed. Check your connection." }
    }
  }
  func request(_ path: String) -> URLRequest {
    var r = URLRequest(url: URL(string: base + "api/" + path)!)
    r.setValue("Bearer " + key, forHTTPHeaderField: "Authorization")
    return r
  }
  func open() {
    pop.orderOut(nil)
    NSWorkspace.shared.open(URL(string: base+"library")!)
  }
  func copy(_ p: Prompt, _ text: String) {
    clipboard(text)
    var r = request("use")
    r.httpMethod = "POST"
    r.setValue("application/json", forHTTPHeaderField: "Content-Type")
    r.httpBody = try? JSONEncoder().encode(["id": p.id])
    URLSession.shared.dataTask(with: r).resume()
  }
  func use(_ p: Prompt, _ text: String, _ paste: Bool) {
    copy(p, text)
    pop.orderOut(nil)
    guard let app = target else { return }
    app.activate()
    if paste && AXIsProcessTrusted() {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.22) {
        guard NSWorkspace.shared.frontmostApplication?.processIdentifier == app.processIdentifier
        else { return }
        for down in [true, false] {
          let event = CGEvent(
            keyboardEventSource: nil, virtualKey: CGKeyCode(kVK_ANSI_V), keyDown: down)
          event?.flags = .maskCommand
          event?.post(tap: .cghidEventTap)
        }
      }
    }
  }
}
let graphite = Color(red: 0.698, green: 0.604, blue: 1)
struct PromptRow: View {
  let prompt: Prompt
  let library: String
  let open: () -> Void
  let copy: () -> Void
  @State private var hovered = false
  @State private var copied = false
  @FocusState private var focused: Bool

  var body: some View {
    HStack {
      Button(action: open) {
        VStack(alignment: .leading) {
          HStack {
            Text(prompt.title).fontWeight(.medium).lineLimit(2)
            if prompt.favorite == true {
              Image(systemName: "star.fill").font(.caption).foregroundStyle(graphite)
            }
          }
          Text(prompt.text).lineLimit(1).foregroundStyle(.secondary)
          Text(library).font(.caption).lineLimit(1).foregroundStyle(graphite)
            .padding(.horizontal, 7).padding(.vertical, 2)
            .background(graphite.opacity(0.10), in: RoundedRectangle(cornerRadius: 5))
            .padding(.top, 2)
        }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
      }.buttonStyle(.plain)
      Button {
        copy()
        copied = true
      } label: {
        Image(systemName: copied ? "checkmark" : "doc.on.doc")
          .foregroundStyle(graphite)
          .opacity(hovered || focused || copied ? 1 : 0)
          .frame(width: 30, height: 30).contentShape(Rectangle())
      }
      .buttonStyle(.plain)
      .focused($focused)
      .accessibilityLabel("Copy " + prompt.title)
      .help(copied ? "Copied" : "Copy prompt")
      .task(id: copied) {
        if copied {
          try? await Task.sleep(for: .milliseconds(1500))
          copied = false
        }
      }
    }
    .contentShape(Rectangle())
    .onHover { hovered = $0 }
  }
}

enum PromptOrder: String, CaseIterable {
  case suggested = "Suggested", relevance = "Relevance", recent = "Recent"
  case updated = "Last updated", used = "Most used", title = "Title A–Z"
}

struct Panel: View {
  @State private var order = PromptOrder.suggested
  @State private var scores = [String: Double]()
  @State private var context = ""

  private func sorted(_ prompts: [Prompt]) -> [Prompt] {
    // Items already arrive in recent order. Stable sorting preserves it on ties.
    switch order {
    case .suggested, .recent: return prompts
    case .relevance: return prompts.sorted { scores[$0.id, default: 0] > scores[$1.id, default: 0] }
    case .updated: return prompts.sorted { $0.updated > $1.updated }
    case .used: return prompts.sorted { $0.uses.count > $1.uses.count }
    case .title: return prompts.sorted { $0.title.localizedStandardCompare($1.title) == .orderedAscending }
    }
  }

  @ObservedObject var dock: Dock
  @State var search = ""
  @State var lib = ""
  @State var favorite = false
  @State var chosen: Prompt?
  @State var fields = [String: String]()
  @FocusState var focus: Bool
  var body: some View {
    VStack(alignment: .leading, spacing: 12) {
      HStack {
        Image(nsImage: NSApp.applicationIconImage).resizable().frame(width: 28, height: 28)
        Text("Cuebit").font(.headline)
        Spacer()
        Button("Open library") { dock.open() }
        Menu {
          Button("Paste pairing key") { dock.pair() }
          Button("Refresh") { dock.refresh() }
          Button("Quit Cuebit") { NSApp.terminate(nil) }
        } label: {
          Image(systemName: "ellipsis.circle")
        }.menuStyle(.borderlessButton).fixedSize()
      }
      Divider()
      if let p = chosen {
        Button("‹ Back") {
          chosen = nil
          fields = [:]
          focus = true
        }
        Text(p.title).font(.headline)
        let result = p.keys.reduce(p.text) { text, k in
          text.replacingOccurrences(
            of: "{{" + k + "}}", with: fields[k]?.isEmpty == false ? fields[k]! : "{{" + k + "}}")
        }
        ScrollView {
          VStack(alignment: .leading) {
            ForEach(p.keys, id: \.self) { k in
              TextField(k, text: Binding(get: { fields[k] ?? "" }, set: { fields[k] = $0 }))
                .textFieldStyle(.roundedBorder)
            }
            Text(result).textSelection(.enabled).frame(maxWidth: .infinity, alignment: .leading)
          }
        }
        HStack {
          Button("Copy") { dock.use(p, result, false) }.keyboardShortcut(.defaultAction)
          if AXIsProcessTrusted(), let target = dock.target {
            Button("Paste in " + (target.localizedName ?? "app")) { dock.use(p, result, true) }
          } else {
            Text("Then press ⌘V in your app").foregroundStyle(.secondary)
          }
        }
      } else {
        Button { dock.desktopSettings() } label: {
          HStack {
            Label("Desktop suggestions", systemImage: "cube")
            Spacer()
            Text(dock.enabled ? (AXIsProcessTrusted() ? "On" : "Needs access") : "Off")
            Image(systemName: "chevron.right")
          }.contentShape(Rectangle())
        }.buttonStyle(.plain).font(.callout).foregroundStyle(dock.enabled ? graphite : Color.secondary)
        TextField("Search prompts", text: $search).textFieldStyle(.roundedBorder).focused($focus)
          .onAppear { focus = true }
        HStack {
          Picker("", selection: $lib) {
            Text("All libraries").tag("")
            ForEach(dock.groups) { g in Text(g.name).tag(g.id) }
          }.labelsHidden()
          Toggle("Favorites", isOn: $favorite).toggleStyle(.button)
        }
        let results = dock.items.filter { p in
          (!favorite || p.favorite == true) && (lib.isEmpty || lib == p.lib)
            && (search.isEmpty || (p.title + p.text).localizedCaseInsensitiveContains(search))
        }
        HStack {
          Text("\(results.count) prompt\(results.count == 1 ? "" : "s")").foregroundStyle(.secondary)
          Spacer()
          Picker("Sort by", selection: $order) {
            ForEach(PromptOrder.allCases, id: \.self) { option in Text(option.rawValue).tag(option) }
          }.fixedSize()
        }.font(.callout)
        if order == .relevance {
          Text(context).font(.caption).foregroundStyle(.secondary)
            .task(id: dock.status) {
              scores = [:]
              context = "Checking this chat on your Mac…"
              guard !dock.items.isEmpty else { context = ""; return }
              let result = await dock.suggestions.ranking(for: dock.target)
              guard !Task.isCancelled else { return }
              (scores, context) = result
            }
        }
        let suggested = order == .suggested && search.isEmpty ? dock.matches.compactMap { id in results.first { $0.id == id } } : []
        let ordered = suggested + sorted(results).filter { p in !suggested.contains { $0.id == p.id } }
        if results.isEmpty || dock.status == "Connecting…" {
          Spacer()
          VStack(spacing: 10) {
            if dock.status == "Syncing…" || dock.status == "Connecting…" { ProgressView().controlSize(.small) }
            Text(dock.items.isEmpty || dock.status == "Connecting…" ? dock.status : "No matches").foregroundStyle(.secondary)
          }.frame(maxWidth: .infinity)
          Spacer()
        } else {
          ScrollView {
            LazyVStack(alignment: .leading) {
              ForEach(ordered) { p in
              if p.id == suggested.first?.id {
                Label("Suggested for this chat", systemImage: "cube.fill")
                  .font(.caption.bold()).foregroundStyle(graphite)
                  .frame(maxWidth: .infinity, alignment: .leading)
              } else if !suggested.isEmpty && p.id == ordered.dropFirst(suggested.count).first?.id {
                Text("Other prompts").font(.caption.bold()).foregroundStyle(.secondary)
                  .frame(maxWidth: .infinity, alignment: .leading)
              }
                PromptRow(prompt: p, library: dock.groups.first { $0.id == p.lib }?.name ?? "No library", open: { chosen = p }, copy: { dock.copy(p, p.text) })
                Divider()
              }
            }
          }
        }
      }
    }.padding(16).frame(maxWidth: .infinity, maxHeight: .infinity).onExitCommand {
      dock.pop.orderOut(nil)
    }
  }
}
let app = NSApplication.shared
let delegate = Dock()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
