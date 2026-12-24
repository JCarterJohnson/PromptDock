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
let base = "http://127.0.0.1:41737/"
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
  let server = Process()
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
        .appendingPathComponent("PromptDock")
      try fm.createDirectory(
        at: dir, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
      let file = dir.appendingPathComponent("pairing")
      if fm.fileExists(atPath: file.path) {
        key = try String(contentsOf: file, encoding: .utf8)
      } else {
        key = UUID().uuidString + UUID().uuidString
        try key.write(to: file, atomically: true, encoding: .utf8)
      }
      server.executableURL = Bundle.main.executableURL!.deletingLastPathComponent()
        .appendingPathComponent("PromptDockServer")
      server.environment = [
        "PROMPTDOCK_KEY": key, "PROMPTDOCK_DATA": dir.path, "HOME": NSHomeDirectory(),
      ]
      try server.run()
    } catch {
      NSAlert(error: error).runModal()
      NSApp.terminate(nil)
      return
    }
    item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    item.button?.image = NSImage(
      systemSymbolName: "square.3.layers.3d", accessibilityDescription: "PromptDock")
    item.button?.toolTip = "PromptDock (⌃⌥P)"
    item.button?.target = self
    item.button?.action = #selector(toggle)
    pop.level = .popUpMenu
    pop.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
    pop.isOpaque = false
    pop.backgroundColor = .clear
    pop.hasShadow = true
    pop.isReleasedWhenClosed = false
    pop.title = "PromptDock"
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
  func applicationWillTerminate(_ note: Notification) { if server.isRunning { server.terminate() } }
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
        .regularMaterial, in: RoundedRectangle(cornerRadius: 20)
      ).overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(.separator)))
    pop.setFrame(frame, display: true)
    pop.makeKeyAndOrderFront(nil)
    Task { @MainActor in
      do {
        let (data, res) = try await URLSession.shared.data(for: request("library"))
        guard (res as? HTTPURLResponse)?.statusCode == 200 else {
          throw URLError(.cannotConnectToHost)
        }
        let db = try JSONDecoder().decode(Library.self, from: data)
        items = db.prompts.sorted { ($0.uses.last ?? $0.updated) > ($1.uses.last ?? $1.updated) }
        groups = db.meta?["Libraries"] ?? []
        status = "Your library is empty"
      } catch { status = "Cannot load library. Reopen PromptDock." }
    }
  }
  func request(_ path: String) -> URLRequest {
    var r = URLRequest(url: URL(string: base + "api/" + path)!)
    r.setValue("Bearer " + key, forHTTPHeaderField: "Authorization")
    return r
  }
  func open() {
    guard server.isRunning else {
      status = "Library service unavailable"
      return
    }
    pop.orderOut(nil)
    NSWorkspace.shared.open(URL(string: base + "#key=" + key)!)
  }
  func use(_ p: Prompt, _ text: String, _ paste: Bool) {
    clipboard(text)
    var r = request("use")
    r.httpMethod = "POST"
    r.setValue("application/json", forHTTPHeaderField: "Content-Type")
    r.httpBody = try? JSONEncoder().encode(["id": p.id])
    URLSession.shared.dataTask(with: r).resume()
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
        Label("PromptDock", systemImage: "square.3.layers.3d").font(.headline)
        Spacer()
        Button("Open library") { dock.open() }
        Menu {
          Button("Copy pairing key") {
            clipboard(dock.key)
            dock.pop.orderOut(nil)
          }
          Button("Quit PromptDock") { NSApp.terminate(nil) }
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
        if results.isEmpty {
          Spacer()
          VStack(spacing: 10) {
            Image(systemName: "folder.fill").font(.system(size: 44)).foregroundStyle(
              Color.accentColor)
            Text(dock.items.isEmpty ? dock.status : "No matches").foregroundStyle(.secondary)
          }.frame(maxWidth: .infinity)
          Spacer()
        } else {
          ScrollView {
            LazyVStack(alignment: .leading) {
              ForEach(results) { p in
                HStack {
                  Button {
                    chosen = p
                  } label: {
                    VStack(alignment: .leading) {
                      Text(p.title).fontWeight(.medium).lineLimit(1)
                      Text(p.text).lineLimit(1).foregroundStyle(.secondary)
                    }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
                  }.buttonStyle(.plain)
                  Button {
                    if p.keys.isEmpty { dock.use(p, p.text, false) } else { chosen = p }
                  } label: {
                    Image(systemName: p.keys.isEmpty ? "doc.on.doc" : "curlybraces")
                  }.help("Copy or fill variables")
                }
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
