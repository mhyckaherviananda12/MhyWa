package engine

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waCommon"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
	"go.mau.fi/whatsmeow/types/events"
	"google.golang.org/protobuf/proto"
)

// Nomor dan nama di berkas uji semuanya karangan.
var (
	me    = types.NewJID("628111000111", types.DefaultUserServer)
	myLID = types.NewJID("990011223344", types.HiddenUserServer)
	sari  = types.NewJID("628222", types.DefaultUserServer)
	group = types.NewJID("12036", types.GroupServer)
)

type fakeWA struct {
	sent      []*waE2E.Message
	reactions []string
	files     map[string][]byte
	fail      error
	n         int
}

func (f *fakeWA) SendMessage(_ context.Context, _ types.JID, m *waE2E.Message, _ ...whatsmeow.SendRequestExtra) (whatsmeow.SendResponse, error) {
	if f.fail != nil {
		return whatsmeow.SendResponse{}, f.fail
	}
	f.n++
	if m.ReactionMessage == nil {
		f.sent = append(f.sent, m)
	} else {
		f.reactions = append(f.reactions, m.ReactionMessage.GetText())
	}
	return whatsmeow.SendResponse{ID: fmt.Sprintf("OUT%d", f.n)}, nil
}
func (f *fakeWA) Upload(context.Context, []byte, whatsmeow.MediaType) (whatsmeow.UploadResponse, error) {
	return whatsmeow.UploadResponse{URL: "u", DirectPath: "/d"}, nil
}
func (f *fakeWA) BuildReaction(_, _ types.JID, id types.MessageID, r string) *waE2E.Message {
	return &waE2E.Message{ReactionMessage: &waE2E.ReactionMessage{Text: &r, Key: &waCommon.MessageKey{ID: &id}}}
}

type fakeHost struct{}

func (fakeHost) Event(string, string)                 {}
func (fakeHost) PcmToOgg([]byte, int) ([]byte, error) { return []byte("OggS-tiruan"), nil }
func (fakeHost) Thumbnail([]byte) ([]byte, error)     { return []byte{0xff, 0xd8}, nil }

func jpg(w, h int) []byte {
	var b bytes.Buffer
	_ = jpeg.Encode(&b, image.NewRGBA(image.Rect(0, 0, w, h)), nil)
	return b.Bytes()
}

func text(s string) *waE2E.Message { return &waE2E.Message{Conversation: &s} }

type chatRig struct {
	*bridge
	t        *testing.T
	dir      string
	wa       *fakeWA
	fetched  int
	fetchErr error
	read     []string
	older    *types.MessageInfo
}

func newChatRig(t *testing.T) *chatRig {
	t.Helper()
	_ = Configure("")
	r := &chatRig{t: t, dir: filepath.Join(t.TempDir(), "engine"), wa: &fakeWA{files: map[string][]byte{}}}
	x, err := openInbox(r.dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { x.db.Close(); inboxMu.Lock(); delete(inboxes, r.dir); inboxMu.Unlock() })
	r.bridge = newBridge(x, fakeHost{}, r.wa)
	r.ownIDs = func() (types.JID, types.JID) { return me, myLID }
	names := map[types.JID]types.ContactInfo{sari: {Found: true, FullName: "Sari Dewi"}}
	r.line = &line{
		contact:  func(j types.JID) types.ContactInfo { return names[j] },
		contacts: func() map[types.JID]types.ContactInfo { return names },
		settings: func(types.JID) types.LocalChatSettings { return types.LocalChatSettings{} },
		groups: func() ([]*types.GroupInfo, error) {
			return []*types.GroupInfo{{JID: group, GroupName: types.GroupName{Name: "Kelas E1"}}}, nil
		},
		fetch: func(_ context.Context, m whatsmeow.DownloadableMessage, f whatsmeow.File) error {
			r.fetched++
			if r.fetchErr != nil {
				return r.fetchErr
			}
			data, ok := r.wa.files[m.GetDirectPath()]
			if !ok {
				return errors.New("tidak ada")
			}
			_, err := f.Write(data)
			return err
		},
		retry: func(*types.MessageInfo, []byte) (string, error) { return "", errors.New("HP tidak menjawab") },
		markRead: func(ids []types.MessageID, _ time.Time, chat, sender types.JID) error {
			r.read = append(r.read, strings.Join(ids, ","))
			return nil
		},
		older: func(i *types.MessageInfo, n int) error { r.older = i; return nil },
		revoke: func(chat, _ types.JID, id types.MessageID) *waE2E.Message {
			return &waE2E.Message{ProtocolMessage: &waE2E.ProtocolMessage{Type: waE2E.ProtocolMessage_REVOKE.Enum(), Key: &waCommon.MessageKey{ID: &id, FromMe: proto.Bool(true)}}}
		},
	}
	return r
}

// come mengantar satu pesan seperti dari WhatsApp sungguhan.
func (r *chatRig) come(chat, sender types.JID, id string, own bool, m *waE2E.Message) {
	r.record(&events.Message{Message: m, Info: types.MessageInfo{ID: id, PushName: "Budi", Timestamp: r.now(),
		MessageSource: types.MessageSource{Chat: chat, Sender: sender, IsFromMe: own, IsGroup: chat.Server == types.GroupServer}}}, true)
}

func (r *chatRig) call(method string, args map[string]any, out any) error {
	r.t.Helper()
	data, _ := json.Marshal(args)
	var a chatArgs
	_ = json.Unmarshal(data, &a)
	res, err := chatDo(r.view, r.bridge, true, method, a)
	if err != nil {
		return err
	}
	data, err = json.Marshal(res)
	if err == nil && out != nil {
		err = json.Unmarshal(data, out)
	}
	return err
}

func (r *chatRig) chats() []chatRow {
	r.t.Helper()
	var out struct{ Chats []chatRow }
	if err := r.call("list", nil, &out); err != nil {
		r.t.Fatal(err)
	}
	return out.Chats
}

func (r *chatRig) msgs(chat types.JID) []msgRow {
	r.t.Helper()
	var out struct{ Msgs []msgRow }
	if err := r.call("messages", map[string]any{"chat": chat.String()}, &out); err != nil {
		r.t.Fatal(err)
	}
	return out.Msgs
}
