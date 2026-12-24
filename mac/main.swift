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
    item.button?.image = NSImage(
      systemSymbolName: "text.quote", accessibilityDescription: "Cuebit")
    item.button?.toolTip = "Cuebit (⌃⌥P)"
    item.button?.target = self
    item.button?.action = #selector(toggle)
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
    let width = min(380, safe.width)
    let height = min(440, safe.height)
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
    items = []
    groups = []
    guard !key.isEmpty else {
      status = "Pair this Mac in Cuebit Settings."
      return
    }
    status = "Syncing…"
    Task { @MainActor in
      do {
        let (data, res) = try await URLSession.shared.data(for: request("library"))
        guard (res as? HTTPURLResponse)?.statusCode == 200 else {
          status = "Pair this Mac again in Cuebit Settings."
          return
        }
        let db = try JSONDecoder().decode(Library.self, from: data)
        items = db.prompts.sorted { ($0.uses.last ?? $0.updated) > ($1.uses.last ?? $1.updated) }
        groups = db.meta?["Libraries"] ?? []
        status = "Your library is empty"
      } catch { status = "Cannot sync. Check your connection." }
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
            Text(prompt.title).fontWeight(.medium).lineLimit(1)
            if prompt.favorite == true {
              Image(systemName: "star.fill").font(.caption).foregroundStyle(graphite)
            }
          }
          Text(prompt.text).lineLimit(1).foregroundStyle(.secondary)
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

struct Panel: View {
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
              ForEach(results) { p in
                PromptRow(prompt: p, open: { chosen = p }, copy: { dock.copy(p, p.text) })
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
