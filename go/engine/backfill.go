package engine

import (
	"database/sql"
	"os"
	"path/filepath"
	"time"

	"go.mau.fi/whatsmeow/types"
)

// Melengkapi chat dengan pesan lama. WhatsApp mengirim riwayat sendiri saat baru ditautkan. Yang isinya masih sedikit
// dimintakan ke HP utama.

const (
	fillChats = 20 // obrolan yang pesan lamanya diminta sendiri, sisanya saat dibuka
	fillTries = 3
)

var (
	fillGap  = 5 * time.Second
	fillWait = 30 * time.Second
)

// anchor adalah satu pesan yang dikenal. HP utama mengirim pesan yang lebih lama daripada pesan itu.
type anchor struct {
	ID   string
	Mine bool
}

// sessionAnchors mencari pesan pertama dan terakhir satu obrolan di catatan sesi WhatsApp. Sesi hanya menyimpan nomor
// pesannya, bukan isinya. Dipakai untuk chat yang belum punya pesan di sini.
func sessionAnchors(dir string, chat types.JID, own ...types.JID) []anchor {
	path := filepath.Join(dir, "wa.db")
	if _, err := os.Stat(path); err != nil {
		return nil
	}
	db, err := sql.Open("sqlite3", "file:"+path+"?mode=ro&_busy_timeout=5000")
	if err != nil {
		return nil
	}
	defer db.Close()
	rows, err := db.Query(`SELECT sender_jid, message_id FROM whatsmeow_message_secrets WHERE rowid IN(
		(SELECT MAX(rowid) FROM whatsmeow_message_secrets WHERE chat_jid=?1), (SELECT MIN(rowid) FROM whatsmeow_message_secrets WHERE chat_jid=?1))
		ORDER BY rowid DESC`, chat.ToNonAD().String())
	if err != nil {
		logs.add("Catatan pesan lama tidak bisa dibaca, " + err.Error())
		return nil
	}
	defer rows.Close()
	var out []anchor
	for rows.Next() {
		var sender string
		var a anchor
		if rows.Scan(&sender, &a.ID) != nil || a.ID == "" {
			continue
		}
		if s, err := types.ParseJID(sender); err == nil {
			for _, o := range own {
				a.Mine = a.Mine || o.User != "" && o.User == s.User && o.Server == s.Server
			}
		}
		out = append(out, a)
	}
	return out
}

func (x *inbox) meta(key string) (v string) {
	_ = x.db.QueryRow(`SELECT v FROM meta WHERE k=?`, key).Scan(&v)
	return v
}

func (x *inbox) setMeta(key, v string) {
	x.mu.Lock()
	defer x.mu.Unlock()
	x.exec(`INSERT OR REPLACE INTO meta(k,v) VALUES(?,?)`, key, v)
}

// prime dijalankan setiap kali tersambung. Yang berat hanya dikerjakan sekali.
func (b *bridge) prime() {
	if !b.filling.CompareAndSwap(false, true) {
		return
	}
	defer b.filling.Store(false)
	if time.Since(b.groupsAt) > time.Hour { // sambungan yang putus nyambung tidak perlu mengambilnya terus
		b.learnGroups()
		b.groupsAt = time.Now()
	}
	b.learnSettings()
	b.learnStickers()
	b.fill()
}

// fill meminta pesan lama untuk obrolan yang paling baru dipakai, pelan pelan. Kalau HP utama tidak menjawab, berhenti
// dan dicoba lagi saat tersambung berikutnya.
func (b *bridge) fill() {
	x := b.view
	tries := x.meta("filled")
	if tries == "done" || len(tries) >= fillTries {
		return
	}
	rows, err := x.db.Query(`SELECT jid FROM chats WHERE jid<>? AND name<>'' AND at>0 AND (SELECT COUNT(*) FROM msgs WHERE chat=chats.jid)<20
		ORDER BY at DESC LIMIT ?`, statusRoom, fillChats)
	if err != nil {
		return
	}
	var rooms []string
	for rows.Next() {
		var r string
		if rows.Scan(&r) == nil {
			rooms = append(rooms, r)
		}
	}
	rows.Close()
	if len(rooms) == 0 {
		return
	}
	x.setMeta("filled", tries+"x")
	before := b.answered.Load()
	for i, r := range rooms {
		if !b.connected() || b.chatOlder(r) != nil {
			continue
		}
		time.Sleep(fillGap)
		if i == 2 && b.answered.Load() == before {
			time.Sleep(fillWait)
			if b.answered.Load() == before {
				logs.add("HP utama belum mengirim pesan lama. Buka WhatsApp di HP itu supaya terkirim")
				return
			}
		}
	}
	if b.answered.Load() > before {
		x.setMeta("filled", "done")
	}
}
