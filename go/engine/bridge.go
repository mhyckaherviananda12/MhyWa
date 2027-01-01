package engine

import (
	"context"
	"errors"
	"net/http"
	"sync/atomic"
	"time"

	"go.mau.fi/whatsmeow"
	"go.mau.fi/whatsmeow/proto/waE2E"
	"go.mau.fi/whatsmeow/types"
)

// waClient adalah bagian klien WhatsApp yang dipakai untuk mengirim (diganti tiruan saat diuji).
type waClient interface {
	SendMessage(ctx context.Context, to types.JID, message *waE2E.Message, extra ...whatsmeow.SendRequestExtra) (whatsmeow.SendResponse, error)
	Upload(ctx context.Context, plaintext []byte, appInfo whatsmeow.MediaType) (whatsmeow.UploadResponse, error)
	BuildReaction(chat, sender types.JID, id types.MessageID, reaction string) *waE2E.Message
}

// bridge menghubungkan WhatsApp dengan penyimpanan chat. Tidak ada pesan yang dikirim tanpa diminta dari aplikasi.
type bridge struct {
	view *inbox
	line *line
	host Host
	wa   waClient

	ownIDs    func() (types.JID, types.JID)
	connected func() bool
	phoneOf   func(types.JID) types.JID // nomor telepon di balik alamat LID
	lidOf     func(types.JID) types.JID // kebalikannya
	now       func() time.Time

	answered atomic.Int32 // jawaban HP utama atas permintaan pesan lama
	filling  atomic.Bool
	faces    faceQueue
	groupsAt time.Time // terakhir kali daftar grup diambil
}

func newBridge(x *inbox, host Host, wa waClient) *bridge {
	return &bridge{
		view: x, line: &line{}, host: host, wa: wa,
		ownIDs:    func() (types.JID, types.JID) { return types.EmptyJID, types.EmptyJID },
		connected: func() bool { return true },
		phoneOf:   func(types.JID) types.JID { return types.EmptyJID },
		lidOf:     func(types.JID) types.JID { return types.EmptyJID },
		now:       time.Now,
	}
}

var httpClient = &http.Client{Timeout: 5 * time.Minute}

// userError adalah galat yang pesannya boleh langsung ditampilkan.
type userError string

func (e userError) Error() string { return string(e) }

func explain(err error) string {
	var u userError
	if errors.As(err, &u) {
		return string(u)
	}
	if errors.Is(err, context.DeadlineExceeded) {
		return "WhatsApp kelamaan menjawab. Coba lagi ya."
	}
	return "Gagal diproses, coba lagi ya."
}

func (b *bridge) upload(ctx context.Context, data []byte, t whatsmeow.MediaType) (whatsmeow.UploadResponse, error) {
	up, err := b.wa.Upload(ctx, data, t)
	if err != nil {
		logs.add("Unggahan gagal, " + err.Error())
		return up, userError("Gagal mengirim berkasnya, coba lagi ya.")
	}
	return up, nil
}

func textOf(m *waE2E.Message) string {
	for _, s := range []string{
		m.GetConversation(), m.GetExtendedTextMessage().GetText(), m.GetImageMessage().GetCaption(),
		m.GetVideoMessage().GetCaption(), m.GetDocumentMessage().GetCaption(),
	} {
		if s != "" {
			return s
		}
	}
	return ""
}

func contextOf(m *waE2E.Message) *waE2E.ContextInfo {
	for _, c := range []*waE2E.ContextInfo{
		m.GetExtendedTextMessage().GetContextInfo(), m.GetImageMessage().GetContextInfo(),
		m.GetVideoMessage().GetContextInfo(), m.GetDocumentMessage().GetContextInfo(),
		m.GetAudioMessage().GetContextInfo(), m.GetStickerMessage().GetContextInfo(),
		m.GetLocationMessage().GetContextInfo(), m.GetLiveLocationMessage().GetContextInfo(), m.GetContactMessage().GetContextInfo(),
		m.GetContactsArrayMessage().GetContextInfo(), pollOf(m).GetContextInfo(), m.GetEventMessage().GetContextInfo(),
	} {
		if c != nil {
			return c
		}
	}
	return nil
}

// unwrap membuka bungkus pesan sementara dan dokumen berketerangan.
// Media sekali lihat sengaja tidak dibuka.
func unwrap(m *waE2E.Message) *waE2E.Message {
	for i := 0; i < 4 && m != nil; i++ {
		switch {
		case m.GetEphemeralMessage().GetMessage() != nil:
			m = m.GetEphemeralMessage().GetMessage()
		case m.GetDocumentWithCaptionMessage().GetMessage() != nil:
			m = m.GetDocumentWithCaptionMessage().GetMessage()
		default:
			return m
		}
	}
	return m
}

func viewOnce(m *waE2E.Message) bool {
	return m.GetViewOnceMessage() != nil || m.GetViewOnceMessageV2() != nil || m.GetViewOnceMessageV2Extension() != nil ||
		m.GetImageMessage().GetViewOnce() || m.GetVideoMessage().GetViewOnce() || m.GetAudioMessage().GetViewOnce()
}

func clip(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n])
}
