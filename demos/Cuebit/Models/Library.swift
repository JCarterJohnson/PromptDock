import SwiftUI

enum Look: String, CaseIterable {
    case graphite = "Graphite", linen = "Linen", ink = "Ink"
    var dark: Bool { self != .linen }
    var accent: Color { color(0xb29aff, 0x995021, 0x72c8bf) }
    var rail: Color { color(0x1e1e20, 0xeceae6, 0x141b22) }
    var stack: Color { color(0x242426, 0xf5f4f1, 0x141b22) }
    var page: Color { color(0x2b2b2d, 0xfffefb, 0x1a232d) }
    var spacing: CGFloat { self == .ink ? 9 : self == .linen ? 15 : 12 }
    func color(_ g: Int,_ l: Int,_ i: Int)->Color {
        let n = self == .graphite ? g : self == .linen ? l : i
        return Color(red:Double(n >> 16)/255,green:Double(n >> 8 & 255)/255,blue:Double(n & 255)/255)
    }
}
let folders = ["Writing","Research","Reselling","Development"]
struct Cue: Identifiable {
    let id = UUID()
    var name: String
    var text: String
    var folder: String
    var star: Bool
    init(_ name:String,_ text:String,_ group:Int,_ star:Bool = false){
        self.name = name;self.text = text;folder = folders[group];self.star = star
    }
    var title: String { name.isEmpty ? "Untitled cue" : name }
    func matches(_ q:String)->Bool { q.isEmpty || (name+" "+text+" "+folder).localizedCaseInsensitiveContains(q) }
}
class Library: ObservableObject {
    @Published var look = Look.graphite
    @Published var cues = [
        Cue("Keep my voice", """
        Edit the draft for clarity while keeping my voice. It should sound like something I’d say out loud.

        Cut repetition and remove any filler before the main point. Keep the details that make it specific, including names, numbers, and examples.

        If a sentence already works, leave it alone.

        Return only the revised draft.
        """,0,true),
        Cue("Compare two sources","Read both sources and identify where they disagree. Quote the strongest evidence for each position, then explain which claim is better supported and why.",1),
        Cue("Write a product listing","Write a concise listing from the photos and notes. Lead with the brand, item, size, and color. Describe visible wear in plain language. Leave out any measurements you can’t confirm.",2,true),
        Cue("Review a pull request","Read the diff and identify changes that could affect existing users. Start with the most consequential issue. Include the affected file and an example input for each finding.",3),
        Cue("Turn notes into an outline","Group the notes by idea. Give each section a short heading and put the strongest point first. Keep conflicting claims together so I can check them later.",0),
        Cue("Estimate resale value","Use recent sold listings in comparable condition to estimate a realistic sale price. Separate shipping, platform fees, and expected net proceeds.",2),
        Cue("Find the original study","Trace the claim back to the original research. Report the sample size, how the outcome was measured, and which conclusions the data supports.",1,true),
        Cue("Draft a follow-up","Turn my meeting notes into a short follow-up email. List decisions first, then open questions. End with one concrete next step.",0),
        Cue("Explain a stack trace","Identify the first failing operation and explain what led to it. Suggest a minimal repair and one test that would catch a regression.",3),
        Cue("Check a citation","Check the source against the statement. Identify what is supported, what is inferred, and what needs a better citation.",1)
    ]
    @Published var filter = "All cues"
    @Published var search = ""
    @Published var selection: UUID?
    @Published var copied: UUID?
    init() { selection = cues.first?.id }
    func filtered(_ f:String)->[Cue] {
        cues.filter{f == "All cues" || (f == "Favorites" ? $0.star : $0.folder == f)}
    }
    var results:[Cue] { filtered(filter).filter{$0.matches(search)} }
    func select(_ f:String) {filter = f;search = "";selection = results.first?.id}
    func add(){
        let c = Cue("","",folders.firstIndex(of:filter) ?? 0,filter == "Favorites")
        search = "";cues.insert(c,at:0);selection = c.id
    }
    func copy(_ c:Cue){
        NSPasteboard.general.clearContents()
        NSPasteboard.general.setString(c.text, forType:.string)
        copied = c.id
        DispatchQueue.main.asyncAfter(deadline:.now()+1.3){self.copied = nil}
    }
}
