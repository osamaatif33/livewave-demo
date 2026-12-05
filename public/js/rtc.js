/* WebRTC plumbing: one RTCPeerConnection per viewer on the host side,
   one per room on the viewer side. Signalling is relayed by the server. */

const RTC_CONFIG = {
  // Local demo runs peer to peer on the same machine, so no STUN/TURN is needed.
  // Production needs a TURN server (and an SFU once a room has many viewers).
  iceServers: [],
};

export function createPeer({ onIce, onTrack, onState }) {
  const pc = new RTCPeerConnection(RTC_CONFIG);
  pc.onicecandidate = (event) => {
    if (event.candidate) onIce(event.candidate);
  };
  if (onTrack) pc.ontrack = onTrack;
  if (onState) pc.onconnectionstatechange = () => onState(pc.connectionState);
  return pc;
}

export async function makeOffer(pc, stream) {
  if (stream) {
    for (const track of stream.getTracks()) pc.addTrack(track, stream);
  }
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  return offer;
}

export async function acceptOffer(pc, description) {
  await pc.setRemoteDescription(new RTCSessionDescription(description));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  return answer;
}

export async function acceptAnswer(pc, description) {
  if (pc.signalingState === 'stable') return;
  await pc.setRemoteDescription(new RTCSessionDescription(description));
}

export async function addCandidate(pc, candidate) {
  try {
    await pc.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (err) {
    // A late candidate after a closed connection is safe to ignore.
  }
}
