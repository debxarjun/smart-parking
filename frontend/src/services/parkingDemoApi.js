const STORAGE_KEY = "parking_demo_state_v1";
const MODE_KEY = "parking_demo_mode";

function createInitialState() {
  const users = [
    { _id: "demo-admin", user_id: 1, username: "admin", password: "admin123", role: "admin", full_name: "System Admin" },
    { _id: "demo-alice", user_id: 2, username: "alice", password: "customer123", role: "customer", full_name: "Alice Johnson" },
    { _id: "demo-userone", user_id: 3, username: "userOne", password: "userOne", role: "customer", full_name: "User One" },
  ];
  const zones = [
    { zone_id: 1, zone_name: "Downtown Central", location: "123 Main St", total_slots: 50, available_slots: 48, hourly_rate: 3.5 },
    { zone_id: 2, zone_name: "Westside Mall", location: "456 West Ave", total_slots: 120, available_slots: 120, hourly_rate: 2 },
    { zone_id: 3, zone_name: "Airport Terminal A", location: "Airport Rd", total_slots: 200, available_slots: 200, hourly_rate: 5 },
    { zone_id: 4, zone_name: "North Park Plaza", location: "789 North Blvd", total_slots: 80, available_slots: 80, hourly_rate: 1.5 },
  ];
  const slots = [];
  let nextSlotId = 1;
  for (const zone of zones) {
    for (let index = 1; index <= zone.total_slots; index += 1) {
      slots.push({
        slot_id: nextSlotId++,
        zone_id: zone.zone_id,
        slot_number: `${zone.zone_name.slice(0, 2).toUpperCase()}-${String(index).padStart(3, "0")}`,
        slot_type: index % 10 === 0 ? "Handicapped" : index % 8 === 0 ? "EV Charging" : "Standard",
        status: zone.zone_id === 1 && index <= 2 ? "Occupied" : "Available",
      });
    }
  }

  const sessions = [
    {
      _id: "demo-session-1",
      user_id: "demo-alice",
      slot_id: 1,
      zone_id: 1,
      slot_number: "DO-001",
      zone_name: "Downtown Central",
      vehicle_plate: "ABC-1234",
      driver_name: "Alice Johnson",
      entry_time: "2026-03-29T08:00:00.000Z",
      exit_time: "2026-03-29T10:30:00.000Z",
      duration_hours: 2.5,
      amount_due: 8.75,
      status: "Completed",
    },
    {
      _id: "demo-session-2",
      user_id: "demo-userone",
      slot_id: 2,
      zone_id: 1,
      slot_number: "DO-002",
      zone_name: "Downtown Central",
      vehicle_plate: "XYZ-5678",
      driver_name: "User One",
      entry_time: "2026-03-29T09:15:00.000Z",
      exit_time: null,
      duration_hours: null,
      amount_due: null,
      status: "Active",
    },
  ];

  return {
    users,
    zones,
    slots,
    sessions,
    vehicles: [
      { _id: "demo-vehicle-1", vehicle_plate: "ABC-1234", user_id: "demo-alice", vehicle_model: "Toyota Prius", fuel_type: "Hybrid" },
      { _id: "demo-vehicle-2", vehicle_plate: "XYZ-5678", user_id: "demo-userone", vehicle_model: "Honda Civic", fuel_type: "Petrol" },
    ],
    payments: [
      { _id: "demo-payment-1", session_ref: "demo-session-1", amount: 8.75, method: "Credit Card", payment_time: "2026-03-29T10:32:00.000Z", status: "Paid" },
      { _id: "demo-payment-2", session_ref: "demo-session-2", amount: null, method: null, payment_time: null, status: "Pending" },
    ],
    next: { user: 4, zone: 5, slot: nextSlotId, session: 3, vehicle: 3, payment: 3 },
  };
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const state = JSON.parse(stored);
      if (state?.users && state?.zones && state?.slots && state?.sessions && state?.payments && state?.vehicles) {
        return state;
      }
    }
  } catch {
    // A damaged local demo snapshot is replaced with a fresh sample workspace.
  }
  const state = createInitialState();
  saveState(state);
  return state;
}

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function errorResponse(message, status = 400) {
  return jsonResponse({ error: message }, status);
}

function cleanUser(user) {
  const { password, ...publicUser } = user;
  return publicUser;
}

function sessionForPayment(state, payment) {
  const session = state.sessions.find((item) => item._id === payment.session_ref);
  return {
    ...payment,
    session_ref: session
      ? {
          _id: session._id,
          driver_name: session.driver_name,
          vehicle_plate: session.vehicle_plate,
          entry_time: session.entry_time,
        }
      : null,
  };
}

function vehicleForResponse(state, vehicle) {
  const owner = state.users.find((user) => user._id === vehicle.user_id);
  return {
    ...vehicle,
    user_id: owner ? { _id: owner._id, username: owner.username, full_name: owner.full_name } : vehicle.user_id,
  };
}

function authUser(headers, state) {
  const token = (headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  let savedAuth = null;
  try {
    savedAuth = JSON.parse(localStorage.getItem("parking_auth") || "null");
  } catch {
    savedAuth = null;
  }
  if (!savedAuth?.token || savedAuth.token !== token || !savedAuth.username) return null;

  let user = state.users.find((item) => item.username.toLowerCase() === savedAuth.username.toLowerCase());
  if (!user) {
    user = {
      _id: savedAuth.userId || `demo-${savedAuth.username}`,
      user_id: state.next.user++,
      username: savedAuth.username,
      password: "",
      role: savedAuth.role || "customer",
      full_name: savedAuth.full_name || savedAuth.username,
    };
    state.users.push(user);
    saveState(state);
  }
  return user;
}

function nextId(state, kind) {
  const id = state.next[kind]++;
  return `demo-${kind}-${id}`;
}

function makeSession(state, payload, user) {
  const session = {
    _id: nextId(state, "session"),
    user_id: user._id,
    slot_id: Number(payload.slot_id),
    zone_id: Number(payload.zone_id),
    slot_number: payload.slot_number,
    zone_name: payload.zone_name,
    vehicle_plate: String(payload.vehicle_plate || "").trim().toUpperCase(),
    driver_name: String(payload.driver_name || user.full_name || user.username).trim(),
    entry_time: payload.entry_time || new Date().toISOString(),
    exit_time: null,
    duration_hours: null,
    amount_due: null,
    status: "Active",
  };
  return session;
}

async function handleDemoRequest(input, init = {}) {
  const inputUrl = input instanceof Request ? input.url : String(input);
  const url = new URL(inputUrl, window.location.origin);
  const method = String(init.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
  const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined));
  let body = {};
  try {
    const rawBody = init.body ?? (input instanceof Request ? await input.clone().text() : "");
    body = rawBody ? JSON.parse(rawBody) : {};
  } catch {
    body = {};
  }

  const path = url.pathname.replace(/^\/api/, "") || "/";
  const state = loadState();

  if (path === "/health" && method === "GET") {
    return jsonResponse({ status: "demo", database: "browser-local", persistent: false });
  }

  if (path === "/auth/login" && method === "POST") {
    const username = String(body.username || "").trim().toLowerCase();
    const user = state.users.find((item) => item.username.toLowerCase() === username);
    if (!user || user.password !== String(body.password || "")) {
      return errorResponse("Invalid username or password", 401);
    }
    return jsonResponse({
      token: `parking-demo-${user._id}`,
      role: user.role,
      username: user.username,
      full_name: user.full_name,
      demo: true,
    });
  }

  if (path === "/auth/register" && method === "POST") {
    const username = String(body.username || "").trim();
    const password = String(body.password || "");
    const fullName = String(body.full_name || "").trim();
    if (!username || !password) return errorResponse("Username and password are required", 400);
    if (state.users.some((item) => item.username.toLowerCase() === username.toLowerCase())) {
      return errorResponse("Username already taken", 409);
    }
    const user = {
      _id: nextId(state, "user"),
      user_id: state.next.user,
      username,
      password,
      role: "customer",
      full_name: fullName || username,
    };
    state.next.user += 1;
    state.users.push(user);
    saveState(state);
    return jsonResponse({ message: "Account created successfully" }, 201);
  }

  if (path === "/seed") return errorResponse("Seeding is not available in the browser demo.", 404);

  const user = authUser(headers, state);
  const requireUser = () => user || errorResponse("Sign in to continue", 401);
  const requireAdmin = () => {
    if (!user) return errorResponse("Sign in to continue", 401);
    if (user.role !== "admin") return errorResponse("Admin access required", 403);
    return null;
  };

  if (path === "/users" && method === "GET") {
    const authError = requireAdmin();
    return authError || jsonResponse([...state.users].sort((a, b) => b.user_id - a.user_id).map(cleanUser));
  }

  const userMatch = path.match(/^\/users\/([^/]+)$/);
  if (userMatch && method === "PUT") {
    const authError = requireAdmin();
    if (authError) return authError;
    const target = state.users.find((item) => item._id === decodeURIComponent(userMatch[1]));
    if (!target) return errorResponse("User not found", 404);
    if (body.username) target.username = String(body.username).trim();
    if (body.full_name !== undefined) target.full_name = String(body.full_name);
    if (body.role && ["admin", "customer"].includes(body.role)) target.role = body.role;
    saveState(state);
    return jsonResponse(cleanUser(target));
  }

  if (path === "/zones" && method === "GET") return jsonResponse(state.zones);

  if (path === "/zones" && method === "POST") {
    const authError = requireAdmin();
    if (authError) return authError;
    const count = Number(body.total_slots);
    if (!String(body.zone_name || "").trim() || !Number.isInteger(count) || count < 1 || count > 1000) {
      return errorResponse("Enter a zone name and a slot count between 1 and 1000.", 400);
    }
    const zone = {
      zone_id: Number(body.zone_id) || state.next.zone++,
      zone_name: String(body.zone_name).trim(),
      location: String(body.location || "").trim(),
      total_slots: count,
      available_slots: count,
      hourly_rate: Number(body.hourly_rate) || 0,
    };
    state.next.zone = Math.max(state.next.zone, zone.zone_id + 1);
    state.zones.push(zone);
    for (let index = 1; index <= count; index += 1) {
      state.slots.push({
        slot_id: state.next.slot++,
        zone_id: zone.zone_id,
        slot_number: `${zone.zone_name.slice(0, 2).toUpperCase()}-${String(index).padStart(3, "0")}`,
        slot_type: index % 10 === 0 ? "Handicapped" : index % 8 === 0 ? "EV Charging" : "Standard",
        status: "Available",
      });
    }
    saveState(state);
    return jsonResponse(zone, 201);
  }

  const zoneMatch = path.match(/^\/zones\/([^/]+)$/);
  if (zoneMatch && method === "PUT") {
    const authError = requireAdmin();
    if (authError) return authError;
    const zone = state.zones.find((item) => item.zone_id === Number(zoneMatch[1]));
    if (!zone) return errorResponse("Zone not found", 404);
    const occupied = zone.total_slots - zone.available_slots;
    const total = Number(body.total_slots);
    if (!Number.isInteger(total) || total < occupied || total < 1) {
      return errorResponse("Total slots cannot be lower than the number currently occupied.", 400);
    }
    zone.zone_name = String(body.zone_name || zone.zone_name).trim();
    zone.location = String(body.location ?? zone.location).trim();
    zone.total_slots = total;
    zone.available_slots = total - occupied;
    zone.hourly_rate = Number(body.hourly_rate ?? zone.hourly_rate);
    saveState(state);
    return jsonResponse(zone);
  }

  if (zoneMatch && method === "DELETE") {
    const authError = requireAdmin();
    if (authError) return authError;
    const zoneId = Number(zoneMatch[1]);
    const zone = state.zones.find((item) => item.zone_id === zoneId);
    if (!zone) return errorResponse("Zone not found", 404);
    if (state.sessions.some((item) => item.zone_id === zoneId && item.status === "Active")) {
      return errorResponse("Cannot delete a zone with active parking sessions", 400);
    }
    state.zones = state.zones.filter((item) => item.zone_id !== zoneId);
    state.slots = state.slots.filter((item) => item.zone_id !== zoneId);
    saveState(state);
    return jsonResponse({ message: "Zone deleted successfully" });
  }

  if (path === "/slots" && method === "GET") return jsonResponse(state.slots);

  const slotMatch = path.match(/^\/slots\/([^/]+)$/);
  if (slotMatch && method === "PUT") {
    const authError = requireAdmin();
    if (authError) return authError;
    const slot = state.slots.find((item) => item.slot_id === Number(slotMatch[1]));
    if (!slot) return errorResponse("Slot not found", 404);
    slot.slot_number = String(body.slot_number || slot.slot_number);
    slot.slot_type = String(body.slot_type || slot.slot_type);
    slot.status = String(body.status || slot.status);
    saveState(state);
    return jsonResponse(slot);
  }

  if (slotMatch && method === "DELETE") {
    const authError = requireAdmin();
    if (authError) return authError;
    const slotId = Number(slotMatch[1]);
    const slot = state.slots.find((item) => item.slot_id === slotId);
    if (!slot) return errorResponse("Slot not found", 404);
    if (state.sessions.some((item) => item.slot_id === slotId && item.status === "Active")) {
      return errorResponse("Cannot delete a slot with an active parking session", 400);
    }
    state.slots = state.slots.filter((item) => item.slot_id !== slotId);
    saveState(state);
    return jsonResponse({ message: "Slot deleted successfully" });
  }

  if (path === "/sessions/my" && method === "GET") {
    const authError = requireUser();
    return authError || jsonResponse(state.sessions.filter((item) => item.user_id === user._id));
  }

  if (path === "/sessions" && method === "GET") {
    const authError = requireAdmin();
    return authError || jsonResponse([...state.sessions].sort((a, b) => b._id.localeCompare(a._id)));
  }

  if (path === "/sessions" && method === "POST") {
    const authError = requireUser();
    if (authError) return authError;
    const plate = String(body.vehicle_plate || "").trim().toUpperCase();
    if (!plate) return errorResponse("Enter a vehicle plate to start a session.", 400);
    if (state.sessions.some((item) => item.status === "Active" && item.vehicle_plate.toLowerCase() === plate.toLowerCase())) {
      return errorResponse(`There is already an active session for vehicle plate "${plate}".`, 400);
    }
    const slot = state.slots.find((item) => item.slot_id === Number(body.slot_id));
    const zone = state.zones.find((item) => item.zone_id === Number(body.zone_id));
    if (!slot || !zone) return errorResponse("Choose a valid zone and parking slot.", 400);
    if (slot.status !== "Available") return errorResponse("That parking slot is no longer available. Refresh and choose another slot.", 409);
    const session = makeSession(state, { ...body, vehicle_plate: plate }, user);
    session._id = nextId(state, "session");
    state.sessions.unshift(session);
    slot.status = "Occupied";
    zone.available_slots = Math.max(0, zone.available_slots - 1);
    state.payments.push({
      _id: nextId(state, "payment"),
      session_ref: session._id,
      amount: null,
      method: null,
      payment_time: null,
      status: "Pending",
    });
    saveState(state);
    return jsonResponse(session, 201);
  }

  const sessionMatch = path.match(/^\/sessions\/([^/]+)$/);
  if (sessionMatch && method === "PUT") {
    const authError = requireUser();
    if (authError) return authError;
    const session = state.sessions.find((item) => item._id === decodeURIComponent(sessionMatch[1]));
    if (!session) return errorResponse("Session not found", 404);
    if (user.role !== "admin" && session.user_id !== user._id) {
      return errorResponse("You can only modify your own sessions", 403);
    }
    const wasActive = session.status === "Active";
    Object.assign(session, body);
    if (session.status === "Completed" && wasActive) {
      const slot = state.slots.find((item) => item.slot_id === session.slot_id);
      const zone = state.zones.find((item) => item.zone_id === session.zone_id);
      if (slot) slot.status = "Available";
      if (zone) zone.available_slots = Math.min(zone.total_slots, zone.available_slots + 1);
      const payment = state.payments.find((item) => item.session_ref === session._id);
      if (payment) {
        payment.amount = Number(session.amount_due) || 0;
        payment.status = "Paid";
        payment.payment_time = session.exit_time || new Date().toISOString();
        payment.method = "Credit Card";
      }
    }
    saveState(state);
    return jsonResponse(session);
  }

  if (path === "/payments/my" && method === "GET") {
    const authError = requireUser();
    if (authError) return authError;
    const sessionIds = new Set(state.sessions.filter((item) => item.user_id === user._id).map((item) => item._id));
    return jsonResponse(state.payments.filter((item) => sessionIds.has(item.session_ref)).map((item) => sessionForPayment(state, item)));
  }

  if (path === "/payments" && method === "GET") {
    const authError = requireAdmin();
    return authError || jsonResponse(state.payments.map((item) => sessionForPayment(state, item)));
  }

  if (path === "/payments" && method === "POST") {
    const authError = requireAdmin();
    if (authError) return authError;
    const payment = {
      _id: nextId(state, "payment"),
      session_ref: String(body.session_ref || ""),
      amount: Number(body.amount) || 0,
      method: body.method || null,
      payment_time: body.payment_time || new Date().toISOString(),
      status: body.status || "Pending",
    };
    state.payments.push(payment);
    saveState(state);
    return jsonResponse(payment, 201);
  }

  const paymentMatch = path.match(/^\/payments\/([^/]+)$/);
  if (paymentMatch && method === "PUT") {
    const authError = requireAdmin();
    if (authError) return authError;
    const payment = state.payments.find((item) => item._id === decodeURIComponent(paymentMatch[1]));
    if (!payment) return errorResponse("Payment not found", 404);
    Object.assign(payment, body);
    saveState(state);
    return jsonResponse(sessionForPayment(state, payment));
  }

  if (path === "/vehicles" && method === "GET") {
    const authError = requireUser();
    if (authError) return authError;
    const vehicles = user.role === "admin" ? state.vehicles : state.vehicles.filter((item) => item.user_id === user._id);
    return jsonResponse(vehicles.map((item) => vehicleForResponse(state, item)));
  }

  if (path === "/vehicles" && method === "POST") {
    const authError = requireUser();
    if (authError) return authError;
    const plate = String(body.vehicle_plate || "").trim().toUpperCase();
    if (!plate) return errorResponse("Vehicle plate is required.", 400);
    if (state.vehicles.some((item) => item.vehicle_plate.toLowerCase() === plate.toLowerCase())) {
      return errorResponse("A vehicle with this plate is already registered.", 409);
    }
    const ownerId = user.role === "admin" && body.user_id ? String(body.user_id) : user._id;
    const vehicle = {
      _id: nextId(state, "vehicle"),
      vehicle_plate: plate,
      user_id: ownerId,
      vehicle_model: String(body.vehicle_model || "").trim(),
      fuel_type: String(body.fuel_type || "Petrol"),
    };
    state.vehicles.push(vehicle);
    saveState(state);
    return jsonResponse(vehicle, 201);
  }

  return errorResponse("Endpoint not found in the local demo API.", 404);
}

function getOrCreateDemoUser(state, auth) {
  const username = String(auth?.username || "").trim();
  if (!username) throw new Error("Sign in to continue.");

  let user = state.users.find(
    (item) => item.username.toLowerCase() === username.toLowerCase()
  );
  if (!user) {
    user = {
      _id: auth.userId || `demo-${username.toLowerCase()}`,
      user_id: state.next.user++,
      username,
      password: "",
      role: auth.role === "admin" ? "admin" : "customer",
      full_name: auth.full_name || username,
    };
    state.users.push(user);
    saveState(state);
  }
  return user;
}

export function getParkingDemoData(resource, auth) {
  const state = loadState();
  const user = getOrCreateDemoUser(state, auth);

  if (resource === "vehicles") {
    const vehicles = user.role === "admin"
      ? state.vehicles
      : state.vehicles.filter((item) => item.user_id === user._id);
    return vehicles.map((item) => vehicleForResponse(state, item));
  }

  if (resource === "users") {
    if (user.role !== "admin") throw new Error("Admin access required");
    return [...state.users]
      .sort((a, b) => b.user_id - a.user_id)
      .map(cleanUser);
  }

  throw new Error("Unsupported demo data request.");
}

export function createParkingDemoVehicle(payload, auth) {
  const state = loadState();
  const user = getOrCreateDemoUser(state, auth);
  const plate = String(payload.vehicle_plate || "").trim().toUpperCase();
  if (!plate) throw new Error("Vehicle plate is required.");
  if (state.vehicles.some((item) => item.vehicle_plate.toLowerCase() === plate.toLowerCase())) {
    throw new Error("A vehicle with this plate is already registered.");
  }

  const ownerId = user.role === "admin" && payload.user_id
    ? String(payload.user_id)
    : user._id;
  if (!state.users.some((item) => item._id === ownerId)) {
    throw new Error("Select a valid vehicle owner.");
  }

  const vehicle = {
    _id: nextId(state, "vehicle"),
    vehicle_plate: plate,
    user_id: ownerId,
    vehicle_model: String(payload.vehicle_model || "").trim(),
    fuel_type: String(payload.fuel_type || "Petrol"),
  };
  state.vehicles.push(vehicle);
  saveState(state);
  return vehicleForResponse(state, vehicle);
}

export function requestParkingDemoApi(input, init = {}) {
  return handleDemoRequest(input, init);
}

export function installParkingDemoApi() {
  if (typeof window === "undefined" || window.__parkingDemoApiInstalled) return;
  window.__parkingDemoApiInstalled = true;
  const liveFetch = window.fetch.bind(window);

  window.fetch = async (input, init = {}) => {
    let url;
    try {
      url = new URL(input instanceof Request ? input.url : String(input), window.location.origin);
    } catch {
      return liveFetch(input, init);
    }
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/")) {
      return liveFetch(input, init);
    }

    let savedAuth = null;
    try {
      savedAuth = JSON.parse(localStorage.getItem("parking_auth") || "null");
    } catch {
      savedAuth = null;
    }
    const isDemoSession = String(savedAuth?.token || "").startsWith("parking-demo-");

    if (localStorage.getItem(MODE_KEY) === "true" || isDemoSession) {
      localStorage.setItem(MODE_KEY, "true");
      return handleDemoRequest(input, init);
    }

    const liveResponse = await liveFetch(input, init);
    if (!liveResponse || typeof liveResponse.status !== "number" || typeof liveResponse.json !== "function") {
      localStorage.setItem(MODE_KEY, "true");
      console.warn("Parking API returned an invalid response; using this browser's local demo workspace.");
      return handleDemoRequest(input, init);
    }
    if (liveResponse.status !== 503) return liveResponse;

    const failure = await liveResponse.clone().json().catch(() => ({}));
    const setupNeeded =
      failure.missing === "MONGODB_URI" ||
      failure.missing === "JWT_SECRET" ||
      /MongoDB connection|parking database is unavailable/i.test(String(failure.error || ""));
    if (!setupNeeded) return liveResponse;

    localStorage.setItem(MODE_KEY, "true");
    console.info("Parking database is not configured; using this browser's local demo workspace.");
    return handleDemoRequest(input, init);
  };
}
