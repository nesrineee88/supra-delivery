import { io } from "socket.io-client";

const SOCKET_URL = "http://localhost:3000";

let socket = null;

export function connecterSocket(token) {
  if (socket) return socket;

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ["websocket"],
  });

  socket.on("connect", () => console.log("🔌 Socket connecté (admin)"));
  socket.on("disconnect", () => console.log("🔌 Socket déconnecté"));
  socket.on("connect_error", (err) => console.error("❌ Erreur socket :", err.message));

  return socket;
}

export function getSocket() {
  return socket;
}

export function deconnecterSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
