import SwiftUI
struct Quick:View {
    @ObservedObject var db:Library
    @State private var q = ""
    @Environment(\.openWindow) private var open
    var body:some View {
        let found = db.cues.filter{$0.matches(q)}
        VStack(spacing:10){
            HStack {
                Image(systemName:"text.quote").foregroundStyle(db.look.accent)
                Text("Cuebit").bold()
                Spacer()
                Button("Open Library"){open(id:"library");NSApp.activate(ignoringOtherApps:true)}
            }
            TextField("Search cues",text:$q).textFieldStyle(.roundedBorder)
            ScrollView{
                VStack(spacing:0){
                    if found.isEmpty { Text("No matching cues").padding() }
                    ForEach(found){c in
                        Button{db.copy(c)}label:{
                            HStack{
                                Text(c.title).lineLimit(1)
                                Spacer()
                                Image(systemName:db.copied == c.id ? "checkmark":"doc.on.doc").foregroundStyle(db.look.accent)
                            }.padding(.vertical,8).contentShape(Rectangle())
                        }.buttonStyle(.plain).disabled(c.text.isEmpty)
                        Divider()
                    }
                }
            }
        }.padding(16).frame(width:345,height:350).background(db.look.page)
        .environment(\.colorScheme,db.look.dark ? .dark : .light)
    }
}
