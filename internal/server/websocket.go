package server

import (
	"encoding/json"
	"log"
	"net/http"
	"os"

	"github.com/MarshalCurrier/mobile-mouse/internal/clipboard"
	"github.com/MarshalCurrier/mobile-mouse/internal/display"
	"github.com/MarshalCurrier/mobile-mouse/internal/input"
	"github.com/MarshalCurrier/mobile-mouse/internal/protocol"
	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

type rawMessage struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data,omitempty"`
}

func handleWebSocket(version string) http.HandlerFunc {
	hostname, _ := os.Hostname()
	if hostname == "" {
		hostname = "Unknown"
	}

	return func(w http.ResponseWriter, r *http.Request) {
		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			log.Printf("websocket upgrade failed: %v", err)
			return
		}
		defer conn.Close()

		log.Printf("client connected: %s", r.RemoteAddr)

		sendJSON(conn, protocol.TypeConnectionEstablished, protocol.ConnectionEstablished{
			ServerName: hostname,
			Version:    version,
		})

		sendJSON(conn, protocol.TypeDisplayInfo, display.GetInfo())

		for {
			_, data, err := conn.ReadMessage()
			if err != nil {
				if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseNormalClosure) {
					log.Printf("websocket read error: %v", err)
				}
				return
			}

			var msg rawMessage
			if err := json.Unmarshal(data, &msg); err != nil {
				sendError(conn, "invalid message format")
				continue
			}

			if err := dispatch(conn, &msg); err != nil {
				log.Printf("dispatch error [%s]: %v", msg.Type, err)
				sendError(conn, err.Error())
			}
		}
	}
}

func dispatch(conn *websocket.Conn, msg *rawMessage) error {
	switch msg.Type {
	case protocol.TypeMouseMove:
		var d protocol.MouseMove
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.MouseMove(d.DX, d.DY)

	case protocol.TypeMouseClick:
		var d protocol.MouseClick
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.MouseClick(d.Button)

	case protocol.TypeMouseDoubleClick:
		var d protocol.MouseDoubleClick
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.MouseDoubleClick(d.Button)

	case protocol.TypeMouseDown:
		var d protocol.MouseDown
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.MouseDown(d.Button)

	case protocol.TypeMouseUp:
		var d protocol.MouseUp
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.MouseUp(d.Button)

	case protocol.TypeMouseScroll:
		var d protocol.MouseScroll
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.MouseScroll(d.DX, d.DY)

	case protocol.TypeKeyType:
		var d protocol.KeyType
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.KeyType(d.Text)

	case protocol.TypeKeyCombo:
		var d protocol.KeyCombo
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.KeyCombo(d.Key, d.Modifiers)

	case protocol.TypeMediaControl:
		var d protocol.MediaControl
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.MediaControl(d.Action)

	case protocol.TypeClipboardGet:
		text, err := clipboard.Get()
		if err != nil {
			return err
		}
		sendJSON(conn, protocol.TypeClipboardData, protocol.ClipboardData{Text: text})

	case protocol.TypeClipboardSet:
		var d protocol.ClipboardSet
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		if err := clipboard.Set(d.Text); err != nil {
			return err
		}

	case protocol.TypeGesturePinch:
		var d protocol.GesturePinch
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.GesturePinch(d.Scale, d.CenterX, d.CenterY)

	case protocol.TypeGestureSwipe:
		var d protocol.GestureSwipe
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.GestureSwipe(d.Fingers, d.Direction)

	case protocol.TypePowerControl:
		var d protocol.PowerControl
		if err := json.Unmarshal(msg.Data, &d); err != nil {
			return err
		}
		input.PowerControl(d.Action)

	default:
		sendError(conn, "unknown message type: "+msg.Type)
	}

	return nil
}

func sendJSON(conn *websocket.Conn, msgType string, data interface{}) {
	msg := protocol.Message{Type: msgType, Data: data}
	if err := conn.WriteJSON(msg); err != nil {
		log.Printf("websocket write error: %v", err)
	}
}

func sendError(conn *websocket.Conn, message string) {
	sendJSON(conn, protocol.TypeError, protocol.ErrorMessage{Message: message})
}
