import SwiftUI
struct Workspace:View {
    @ObservedObject var db:Library
    @FocusState private var searching:Bool
    var look:Look { db.look }
    var body:some View {
        HStack(spacing:0){
            VStack(alignment:.leading,spacing:3){
                HStack(spacing:8){
                    Image(systemName:"text.quote").font(.system(size:21,weight:.semibold)).foregroundStyle(look.accent)
                    Text("Cuebit").font(.system(size:18,weight:.bold))
                }.padding(.leading,10).padding(.top,46).padding(.bottom,20)
                entry("All cues","square.stack")
                entry("Favorites","star")
                Text("Libraries").font(.callout.weight(.medium)).foregroundStyle(.secondary).padding(.leading,10).padding(.top,21).padding(.bottom,5)
                ForEach(folders,id:\.self){f in entry(f,"folder")}
                Spacer()
                Divider().padding(.bottom,7)
                HStack{
                    Image(systemName:"paintpalette").foregroundStyle(.secondary)
                    Picker("Appearance",selection:$db.look){
                        ForEach(Look.allCases,id:\.self){a in Text(a.rawValue).tag(a)}
                    }.labelsHidden().pickerStyle(.menu).frame(maxWidth:.infinity)
                }.padding(.horizontal,7).padding(.bottom,18)
            }.padding(.horizontal,12).frame(width:194).background(look.rail)
            Divider()
            VStack(spacing:0){
                HStack(spacing:8){
                    Image(systemName:"magnifyingglass")
                    TextField("Search cues",text:$db.search).textFieldStyle(.plain).focused($searching)
                    if db.search.isEmpty {Text("⌘F").font(.caption)}else{Button{db.search = ""}label:{Image(systemName:"xmark.circle.fill")}.buttonStyle(.plain)}
                }.foregroundStyle(.secondary).padding(8).background(.primary.opacity(0.055),in:RoundedRectangle(cornerRadius:7)).padding(.horizontal,14).padding(.top,18).padding(.bottom,17)
                HStack{
                    Text(db.filter).font(.headline)
                    Spacer()
                    Button{db.add()}label:{Image(systemName:"square.and.pencil").font(.system(size:15))}.buttonStyle(.plain).help("New cue (⌘N)")
                }.padding(.horizontal,20).padding(.bottom,12)
                ScrollViewReader { proxy in
                    ScrollView{
                        LazyVStack(spacing:2){
                            if db.results.isEmpty {Text("No matching cues").foregroundStyle(.secondary).padding()}
                            ForEach(db.results){c in
                                Button{db.selection = c.id}label:{
                                    VStack(alignment:.leading,spacing:5){
                                        HStack{
                                            Text(c.title).font(.system(size:14,weight:.medium)).lineLimit(1)
                                            Spacer()
                                            if c.star{Image(systemName:"star.fill").font(.caption).foregroundStyle(look.accent)}
                                        }
                                        Text(c.text.isEmpty ? "New cue":c.text).lineLimit(look == .linen ? 2 : 1).font(.system(size:12)).foregroundStyle(.secondary).multilineTextAlignment(.leading)
                                    }.padding(.horizontal,12).padding(.vertical,look.spacing)
                                    .background(db.selection == c.id ? look.accent.opacity(0.16):.clear,in:RoundedRectangle(cornerRadius:6)).contentShape(Rectangle())
                                }.buttonStyle(.plain).id(c.id)
                            }
                        }.padding(.horizontal,9).padding(.bottom,12)
                    }.onChange(of:db.selection){_,id in if let id {proxy.scrollTo(id)}}
                }
            }.frame(minWidth:240,idealWidth:294,maxWidth:315,maxHeight:.infinity,alignment:.top).background(look.stack)
            Divider()
            if let index = db.cues.firstIndex(where:{$0.id == db.selection}){
                Editor(db:db,c:$db.cues[index]).id(db.cues[index].id)
            }else{
                ContentUnavailableView("No cue selected",systemImage:"text.quote").frame(maxWidth:.infinity,maxHeight:.infinity).background(look.page)
            }
        }.ignoresSafeArea(.container,edges:.top).tint(look.accent)
        .background(Button("Search"){searching = true}.keyboardShortcut("f").opacity(0))
        .onChange(of:db.search){_,_ in db.selection = db.results.first?.id}
    }
    func entry(_ f:String,_ icon:String)->some View{
        Button{db.select(f)}label:{
            HStack(spacing:9){
                Image(systemName:icon).frame(width:18).foregroundStyle(db.filter == f ? look.accent:Color.secondary)
                Text(f)
                Spacer()
                Text(String(db.filtered(f).count)).font(.caption).foregroundStyle(.secondary)
            }.padding(.horizontal,10).padding(.vertical,8)
            .background(db.filter == f ? Color.primary.opacity(0.075):.clear,in:RoundedRectangle(cornerRadius:6)).contentShape(Rectangle())
        }.buttonStyle(.plain)
    }
}
