import SwiftUI
class Delegate:NSObject,NSApplicationDelegate{
    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        NSApp.activate(ignoringOtherApps:true)
    }
}
@main struct Cuebit: App {
    @NSApplicationDelegateAdaptor(Delegate.self) var delegate
    @StateObject var library = Library()
    var body:some Scene {
        Window("Cuebit",id:"library"){
            Workspace(db:library).frame(minWidth:830,minHeight:500)
                .preferredColorScheme(library.look.dark ? .dark : .light)
        }.windowStyle(.hiddenTitleBar).defaultSize(width:1110,height:680)
        .commands {
            CommandGroup(replacing:.newItem){ Button("New Cue"){library.add()}.keyboardShortcut("n") }
            CommandMenu("Appearance"){
                ForEach(Array(Look.allCases.enumerated()),id:\.offset){i,look in
                    Button(look.rawValue){library.look = look}.keyboardShortcut(KeyEquivalent(Character(String(i+1))))
                }
            }
        }
        MenuBarExtra("Cuebit",systemImage:"text.quote"){Quick(db:library)}.menuBarExtraStyle(.window)
    }
}
