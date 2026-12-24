package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"golang.org/x/oauth2"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

//go:embed dist
var assets embed.FS

type Message struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}
type Prompt struct {
	ID       string    `json:"id"`
	Title    string    `json:"title"`
	Messages []Message `json:"messages"`
	Share    string    `json:"share"`
	Uses     []int64   `json:"uses"`
}
type Library struct {
	Rev     int              `json:"rev"`
	Prompts []map[string]any `json:"prompts"`
	Meta    map[string]any   `json:"meta"`
}

var dir, origin, key string
var hosted bool
var lock sync.Mutex
var sessions = map[string]string{}
var oauth oauth2.Config

func random() string { b := make([]byte, 32); rand.Read(b); return hex.EncodeToString(b) }
func read(name string) (Library, error) {
	var l Library
	b, e := os.ReadFile(filepath.Join(dir, name+".json"))
	if os.IsNotExist(e) {
		return Library{Prompts: []map[string]any{}}, nil
	}
	if e == nil {
		e = json.Unmarshal(b, &l)
	}
	return l, e
}
func write(name string, l Library) error {
	path := filepath.Join(dir, name+".json")
	data, e := json.Marshal(l)
	if e != nil {
		return e
	}
	if e = os.WriteFile(path+".tmp", data, 0600); e != nil {
		return e
	}
	return os.Rename(path+".tmp", path)
}
func cookie(w http.ResponseWriter, name, value string) {
	http.SetCookie(w, &http.Cookie{Name: name, Value: value, Path: "/", HttpOnly: true, Secure: hosted, SameSite: http.SameSiteLaxMode})
}
func login(w http.ResponseWriter, r *http.Request) {
	if !hosted {
		http.NotFound(w, r)
		return
	}
	if r.URL.Path == "/login" {
		s := random()
		cookie(w, "state", s)
		http.Redirect(w, r, oauth.AuthCodeURL(s), 302)
		return
	}
	state, e := r.Cookie("state")
	if e != nil || state.Value != r.FormValue("state") {
		http.Error(w, "Invalid sign-in", 403)
		return
	}
	cookie(w, "state", "")
	token, e := oauth.Exchange(r.Context(), r.FormValue("code"))
	if e != nil {
		http.Error(w, "Sign-in failed", 403)
		return
	}
	res, e := oauth.Client(r.Context(), token).Get("https://openidconnect.googleapis.com/v1/userinfo")
	if e != nil {
		http.Error(w, "Google unavailable", 502)
		return
	}
	defer res.Body.Close()
	var user struct{ Sub string }
	if json.NewDecoder(res.Body).Decode(&user) != nil || user.Sub == "" {
		http.Error(w, "Unknown user", 403)
		return
	}
	s := random()
	lock.Lock()
	sessions[s] = hex.EncodeToString([]byte(user.Sub))
	lock.Unlock()
	cookie(w, "session", s)
	http.Redirect(w, r, "/", 303)
}
func api(w http.ResponseWriter, r *http.Request) {
	lock.Lock()
	defer lock.Unlock()
	w.Header().Set("Content-Type", "application/json")
	out := json.NewEncoder(w)
	if r.URL.Path == "/api/public" {
		owner, id, ok := strings.Cut(r.URL.Query().Get("id"), ".")
		if ok && id != "" && filepath.Base(owner) == owner && owner != "" {
			l, e := read(owner)
			if e == nil {
				for _, p := range l.Prompts {
					if p["share"] == id {
						out.Encode(map[string]any{"title": p["title"], "messages": p["messages"]})
						return
					}
				}
			}
		}
		http.NotFound(w, r)
		return
	}
	if r.Method != "GET" && r.Header.Get("Content-Type") != "application/json" {
		http.Error(w, "JSON required", 415)
		return
	}
	var session string
	if c, e := r.Cookie("session"); hosted && e == nil {
		session = c.Value
	}
	if !hosted && r.Header.Get("Authorization") == "Bearer "+key {
		session = key
	}
	user := sessions[session]
	if user == "" {
		w.WriteHeader(401)
		out.Encode(map[string]bool{"hosted": hosted})
		return
	}
	if r.URL.Path == "/api/logout" && r.Method == "POST" {
		if hosted {
			delete(sessions, session)
		}
		cookie(w, "session", "")
		out.Encode(true)
		return
	}
	l, e := read(user)
	if e != nil {
		http.Error(w, "Cannot read library", 500)
		return
	}
	if r.Method == "POST" {
		decoder := json.NewDecoder(r.Body)
		switch r.URL.Path {
		case "/api/use":
			var req struct{ ID string }
			if decoder.Decode(&req) != nil {
				http.Error(w, "Invalid selection", 400)
				return
			}
			for _, p := range l.Prompts {
				if p["id"] == req.ID {
					uses, _ := p["uses"].([]any)
					p["uses"] = append(uses, time.Now().UnixMilli())
					break
				}
			}
		case "/api/library":
			var next Library
			if decoder.Decode(&next) != nil || next.Prompts == nil {
				http.Error(w, "Invalid library", 400)
				return
			}
			if next.Rev != l.Rev {
				http.Error(w, "Library changed. Refresh and retry.", 409)
				return
			}
			l = next
		default:
			http.NotFound(w, r)
			return
		}
		l.Rev++
		if write(user, l) != nil {
			http.Error(w, "Save failed", 500)
			return
		}
	}
	out.Encode(struct {
		Library
		Owner  string `json:"owner"`
		Hosted bool   `json:"hosted"`
	}{l, user, hosted})
}
func main() {
	dir = os.Getenv("PROMPTDOCK_DATA")
	if dir == "" {
		log.Fatal("Set PROMPTDOCK_DATA")
	}
	if e := os.MkdirAll(dir, 0700); e != nil {
		log.Fatal(e)
	}
	origin = os.Getenv("PUBLIC_ORIGIN")
	hosted = origin != ""
	addr := "127.0.0.1:41737"
	if hosted {
		oauth = oauth2.Config{ClientID: os.Getenv("GOOGLE_CLIENT_ID"), ClientSecret: os.Getenv("GOOGLE_CLIENT_SECRET"), RedirectURL: origin + "/callback", Scopes: []string{"openid"}, Endpoint: oauth2.Endpoint{AuthURL: "https://accounts.google.com/o/oauth2/v2/auth", TokenURL: "https://oauth2.googleapis.com/token"}}
		if !strings.HasPrefix(origin, "https://") || oauth.ClientID == "" || oauth.ClientSecret == "" {
			log.Fatal("HTTPS and Google OAuth credentials required")
		}
	} else {
		origin = "http://" + addr
		key = os.Getenv("PROMPTDOCK_KEY")
		if len(key) < 32 {
			log.Fatal("Local key required")
		}
		sessions[key] = "local"
	}
	files, _ := fs.Sub(assets, "dist")
	mux := http.NewServeMux()
	mux.Handle("/", http.FileServer(http.FS(files)))
	mux.HandleFunc("/api/", api)
	mux.HandleFunc("/login", login)
	mux.HandleFunc("/callback", login)
	server := http.Server{Addr: addr, ReadHeaderTimeout: 5 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != strings.Split(origin, "//")[1] {
			http.Error(w, "Wrong host", 403)
			return
		}
		w.Header().Set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'")
		w.Header().Set("Cache-Control", "no-store")
		mux.ServeHTTP(w, r)
	})}
	log.Fatal(server.ListenAndServe())
}
