import SwiftUI
struct Editor:View{
    @ObservedObject var db:Library
    @Binding var c:Cue
    @FocusState private var title:Bool
    var look:Look {db.look}
    var body:some View{
        VStack(alignment:.leading,spacing:0){
            HStack(spacing:16){
                Menu {
                    ForEach(folders,id:\.self){f in Button(f){c.folder = f; db.filter = "All cues"}}
                } label: {
                    Label(c.folder,systemImage:"folder")
                }.menuStyle(.borderlessButton).fixedSize().foregroundStyle(.secondary)
                Spacer()
                Button{c.star.toggle();if !c.star && db.filter == "Favorites"{db.selection = db.results.first?.id}}label:{
                    Image(systemName:c.star ? "star.fill":"star").foregroundStyle(c.star ? look.accent:Color.secondary)
                }.buttonStyle(.plain).help("Favorite")
                Button{db.copy(c)}label:{
                    Label(db.copied == c.id ? "Copied":"Copy cue",systemImage:db.copied == c.id ? "checkmark":"doc.on.doc").padding(.horizontal,4)
                }.keyboardShortcut(.return,modifiers:.command).disabled(c.text.isEmpty)
            }.padding(.horizontal,22).padding(.top,20).padding(.bottom,18)
            Divider().opacity(0.55)
            VStack(alignment:.leading,spacing:20){
                TextField("Untitled cue",text:$c.name,axis:.vertical).textFieldStyle(.plain).font(.system(size:look == .linen ? 32:26,weight:.bold,design:look == .linen ? .serif:.default)).focused($title).lineLimit(1...3)
                TextEditor(text:$c.text).font(.system(size:look == .ink ? 14:16,design:look == .ink ? .monospaced : look == .linen ? .serif:.default)).lineSpacing(look == .linen ? 6:4).scrollContentBackground(.hidden).padding(.horizontal,-5)
            }.padding(.horizontal,look == .ink ? 28:38).padding(.top,36)
            HStack{
                Text("Sample library")
                Spacer()
                Text("\(c.text.split(whereSeparator:{$0.isWhitespace}).count) words")
            }.font(.caption).foregroundStyle(.secondary).padding(16)
        }.frame(minWidth:370,maxWidth:.infinity,maxHeight:.infinity).background(look.page)
        .onAppear{title = c.name.isEmpty}
    }
}
