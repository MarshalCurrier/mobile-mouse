package protocol

// Message is the envelope for all WebSocket communication.
type Message struct {
	Type string      `json:"type"`
	Data interface{} `json:"data,omitempty"`
}

// --- Client → Server messages ---

type MouseMove struct {
	DX float64 `json:"dx"`
	DY float64 `json:"dy"`
}

type MouseClick struct {
	Button string `json:"button"` // "left", "right", "middle"
}

type MouseDoubleClick struct {
	Button string `json:"button"`
}

type MouseDown struct {
	Button string `json:"button"`
}

type MouseUp struct {
	Button string `json:"button"`
}

type MouseScroll struct {
	DX float64 `json:"dx"`
	DY float64 `json:"dy"`
}

type KeyType struct {
	Text string `json:"text"`
}

type KeyCombo struct {
	Key       string   `json:"key"`
	Modifiers []string `json:"modifiers"` // "ctrl", "alt", "shift", "meta"
}

type MediaControl struct {
	Action string `json:"action"` // "play_pause", "vol_up", "vol_down", "next", "prev", "mute", "shuffle", "repeat"
}

type PowerControl struct {
	Action string `json:"action"` // "lock", "sleep", "shutdown", "restart", "logoff"
}

type ClipboardSet struct {
	Text string `json:"text"`
}

type GesturePinch struct {
	Scale   float64 `json:"scale"`
	CenterX float64 `json:"centerX"`
	CenterY float64 `json:"centerY"`
}

type GestureSwipe struct {
	Fingers   int    `json:"fingers"`
	Direction string `json:"direction"` // "up", "down", "left", "right"
}

// --- Server → Client messages ---

type ScreenInfo struct {
	X int `json:"x"`
	Y int `json:"y"`
	W int `json:"w"`
	H int `json:"h"`
}

type DisplayInfo struct {
	TotalWidth  int          `json:"totalWidth"`
	TotalHeight int          `json:"totalHeight"`
	Screens     []ScreenInfo `json:"screens"`
}

type ConnectionEstablished struct {
	ServerName string `json:"serverName"`
	Version    string `json:"version"`
}

type ClipboardData struct {
	Text string `json:"text"`
}

type ErrorMessage struct {
	Message string `json:"message"`
}

// Message type constants
const (
	// Client → Server
	TypeMouseMove        = "mouse.move"
	TypeMouseClick       = "mouse.click"
	TypeMouseDoubleClick = "mouse.doubleclick"
	TypeMouseDown        = "mouse.down"
	TypeMouseUp          = "mouse.up"
	TypeMouseScroll      = "mouse.scroll"
	TypeKeyType          = "key.type"
	TypeKeyCombo         = "key.combo"
	TypeMediaControl     = "media.control"
	TypeClipboardGet     = "clipboard.get"
	TypeClipboardSet     = "clipboard.set"
	TypeGesturePinch     = "gesture.pinch"
	TypeGestureSwipe     = "gesture.swipe"
	TypePowerControl     = "power.control"

	// Server → Client
	TypeDisplayInfo            = "display.info"
	TypeConnectionEstablished  = "connection.established"
	TypeClipboardData          = "clipboard.data"
	TypeError                  = "error"
)
