import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

public class Server {

    static final Path PUBLIC_DIR = resolvePublicDir();
    static final Path DATA_FILE = resolveDataFile();

    static final Map<String, User> usersByEmail = new ConcurrentHashMap<>();

    static Path resolvePublicDir() {
        Path cwd = Paths.get("").toAbsolutePath();
        Path folder = cwd.resolve("public");
        if (Files.isDirectory(folder)) {
            return folder;
        }
        Path altFolder = cwd.resolve("Tripe").resolve("public");
        if (Files.isDirectory(altFolder)) {
            return altFolder;
        }
        return folder;
    }
    static Path resolveDataFile() {
        Path cwd = Paths.get("").toAbsolutePath();
        Path file = cwd.resolve("users.txt");
        if (Files.exists(file)) return file;
        Path altFile = cwd.resolve("Tripe").resolve("users.txt");
        return altFile;
    }
    static final Map<String, String> sessions = new ConcurrentHashMap<>();
    static final Map<String, UserData> accountData = new ConcurrentHashMap<>();
    static final List<RoomOffer> AVAILABLE_ROOMS = new ArrayList<>();

    public static void main(String[] args) throws Exception {
        loadUsers();
        ensureDemoAccount();
        initRooms();

        int port = 8080;
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);

        server.createContext("/api/register", Server::handleRegister);
        server.createContext("/api/login", Server::handleLogin);
        server.createContext("/api/logout", Server::handleLogout);
        server.createContext("/api/account", Server::handleAccount);

        server.createContext("/api/flights/search", Server::handleFlightSearch);
        server.createContext("/api/flights/cancel", Server::handleFlightCancel);
        server.createContext("/api/flights/book", Server::handleFlightBook);
        server.createContext("/api/flights/track/add", Server::handleFlightTrackAdd);
        server.createContext("/api/flights/track", Server::handleFlightTrack);

        server.createContext("/api/rooms/book", Server::handleRoomBook);
        server.createContext("/api/rooms/search", Server::handleRoomSearch);

        server.createContext("/api/bookings/cancel", Server::handleBookingCancel);

        server.createContext("/", Server::handleStatic);

        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();

        System.out.println("MakeMyTripe server running at http://localhost:" + port);
        System.out.println("Demo login: demo@farebound.app / demo1234");
        System.out.println("Hotels available: " + AVAILABLE_ROOMS.size());
    }

    // ============ DATA CLASSES ============

    static class User {
        String name, email, salt, hash;
        User(String name, String email, String salt, String hash) {
            this.name = name;
            this.email = email;
            this.salt = salt;
            this.hash = hash;
        }
    }

    static class Flight {
        String no, route, status, eta, gate, date, seat;
        double price;
        Flight(String no, String route, String status, String eta, String gate, String date, String seat) {
            this.no = no;
            this.route = route;
            this.status = status;
            this.eta = eta;
            this.gate = gate;
            this.date = date;
            this.seat = seat;
            this.price = 0;
        }
    }

    static class Booking {
        String id, hotel, checkin, checkout, status;
        double amount;
        Booking(String id, String hotel, String checkin, String checkout, String status, double amount) {
            this.id = id;
            this.hotel = hotel;
            this.checkin = checkin;
            this.checkout = checkout;
            this.status = status;
            this.amount = amount;
        }
    }

    static class Receipt {
        String id, item, date, method;
        double amount;
        Receipt(String id, String item, String date, String method, double amount) {
            this.id = id;
            this.item = item;
            this.date = date;
            this.method = method;
            this.amount = amount;
        }
    }

    static class UserData {
        List<Flight> flights = new ArrayList<>();
        List<Booking> bookings = new ArrayList<>();
        List<Receipt> receipts = new ArrayList<>();
    }

    static class FlightOffer {
        String id, no, route, date, gate, status, eta;
        int seats;
        double price;
        FlightOffer(String id, String no, String route, String date, String gate, String status, String eta, int seats, double price) {
            this.id = id;
            this.no = no;
            this.route = route;
            this.date = date;
            this.gate = gate;
            this.status = status;
            this.eta = eta;
            this.seats = seats;
            this.price = price;
        }
    }

    static class RoomOffer {
        String id, hotel, city, roomType, desc, image;
        double price;
        RoomOffer(String id, String hotel, String city, String roomType, String desc, String image, double price) {
            this.id = id;
            this.hotel = hotel;
            this.city = city;
            this.roomType = roomType;
            this.desc = desc;
            this.image = image;
            this.price = price;
        }
    }

    // ============ INIT ROOMS ============

    static void initRooms() {
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-1", "Taj Mahal Palace", "Mumbai", "Deluxe Sea View",
            "Luxury room with panoramic sea view, king bed",
            "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=400&h=280&fit=crop&crop=center", 14000));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-2", "The Oberoi", "Mumbai", "Premier Room",
            "Premium room with city view, marble bathroom",
            "https://images.unsplash.com/photo-1611892440504-42a792e24d32?w=400&h=280&fit=crop&crop=center", 11000));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-3", "Leela Palace", "Bangalore", "Executive Suite",
            "Spacious suite with separate living area",
            "https://images.unsplash.com/photo-1590490360182-c33d57733427?w=400&h=280&fit=crop&crop=center", 9500));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-4", "ITC Grand", "Delhi", "Classic Room",
            "Elegant room with heritage decor",
            "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&h=280&fit=crop&crop=center", 7200));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-5", "JW Marriott", "Mumbai", "Garden View Room",
            "Beautiful garden view room, king bed",
            "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=400&h=280&fit=crop&crop=center", 8500));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-6", "Hyatt Regency", "Bangalore", "Business Room",
            "Executive room with work desk",
            "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=400&h=280&fit=crop&crop=center", 7800));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-7", "The Lalit", "Delhi", "Luxury Suite",
            "Premium suite with city views",
            "https://images.unsplash.com/photo-1584132967334-10e028bd69f7?w=400&h=280&fit=crop&crop=center", 10500));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-8", "Radisson Blu", "Goa", "Sea View Room",
            "Beach-facing room with balcony",
            "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=400&h=280&fit=crop&crop=center", 6500));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-9", "JW Marriott", "Pune", "Club Room",
            "City-view room with club lounge access",
            "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=400&h=280&fit=crop&crop=center", 7800));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-10", "Hyatt Regency", "Pune", "Premium Room",
            "Modern room with spacious workspace",
            "https://images.unsplash.com/photo-1512917760584-0f36d78e8b17?w=400&h=280&fit=crop&crop=center", 8400));
        AVAILABLE_ROOMS.add(new RoomOffer("ROOM-11", "The Corinthians Resort", "Pune", "Luxury Suite",
            "Suite with balcony and garden views",
            "https://images.unsplash.com/photo-1512917622954-1d4bb1d9fdc0?w=400&h=280&fit=crop&crop=center", 11500));
    }

    static UserData seedFor(String name) {
        UserData d = new UserData();
        int s = Math.abs(name.hashCode()) % 3;
        d.flights.add(new Flight("FB " + (204 + s * 7), "DEL → BOM", "ontime", "On time",
                "B1" + s, "2026-07-20", "14A"));
        d.flights.add(new Flight("FB " + (517 + s * 3), "BLR → GOI", "delayed", "Delayed 40m",
                "C0" + (s + 1), "2026-07-25", "—"));
        d.bookings.add(new Booking("BK-" + (8841 + s * 111), "Hotel Meridian, Goa",
                "2026-07-25", "2026-07-28", "confirmed", 11200 + s * 500));
        d.bookings.add(new Booking("BK-" + (7723 + s * 97), "Lakeview Residency, Udaipur",
                "2026-08-10", "2026-08-12", "confirmed", 8600 + s * 300));
        d.receipts.add(new Receipt("RCPT-" + (4001 + s * 81), "Flight FB " + (204 + s * 7) + " · DEL-BOM",
                "2026-07-01", "UPI", 7240 + s * 100));
        d.receipts.add(new Receipt("RCPT-" + (4502 + s * 63), "Hotel Meridian, Goa · 3 nights",
                "2026-07-02", "Credit card", 11200 + s * 500));
        return d;
    }

    static void ensureDemoAccount() throws IOException {
        String email = "demo@farebound.app";
        if (usersByEmail.containsKey(email)) return;
        String salt = randomHex(16);
        String hash = sha256Hex(salt + "demo1234");
        User u = new User("Demo Traveller", email, salt, hash);
        usersByEmail.put(email, u);
        appendUser(u);
        accountData.put(email, seedFor(u.name));
    }

    static void loadUsers() throws IOException {
        if (!Files.exists(DATA_FILE)) return;
        for (String line : Files.readAllLines(DATA_FILE, StandardCharsets.UTF_8)) {
            if (line.trim().isEmpty()) continue;
            String[] p = line.split("\t");
            if (p.length < 4) continue;
            User u = new User(p[1], p[0], p[2], p[3]);
            usersByEmail.put(u.email, u);
            accountData.put(u.email, seedFor(u.name));
        }
    }

    static void appendUser(User u) throws IOException {
        String line = u.email + "\t" + u.name + "\t" + u.salt + "\t" + u.hash + System.lineSeparator();
        Files.write(DATA_FILE, line.getBytes(StandardCharsets.UTF_8),
                StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    // ============ AUTH HANDLERS ============

    static void handleRegister(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> body = parseJson(readBody(ex));
        String name = body.getOrDefault("name", "").trim();
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");

        if (name.isEmpty() || email.isEmpty() || password.length() < 6) {
            sendJson(ex, 400, "{\"ok\":false,\"error\":\"Fill in all fields — password needs 6+ characters.\"}");
            return;
        }
        if (usersByEmail.containsKey(email)) {
            sendJson(ex, 400, "{\"ok\":false,\"error\":\"An account with this email already exists.\"}");
            return;
        }
        String salt = randomHex(16);
        String hash = sha256Hex(salt + password);
        User u = new User(name, email, salt, hash);
        usersByEmail.put(email, u);
        appendUser(u);
        accountData.put(email, seedFor(name));

        String token = randomHex(24);
        sessions.put(token, email);
        ex.getResponseHeaders().add("Set-Cookie", "session=" + token + "; Path=/; HttpOnly");
        sendJson(ex, 200, "{\"ok\":true,\"token\":\"" + token + "\",\"user\":{\"name\":\"" + esc(name) + "\",\"email\":\"" + esc(email) + "\"}}");
    }

    static void handleLogin(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> body = parseJson(readBody(ex));
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");

        User u = usersByEmail.get(email);
        if (u == null || !u.hash.equals(sha256Hex(u.salt + password))) {
            sendJson(ex, 400, "{\"ok\":false,\"error\":\"Invalid email or password.\"}");
            return;
        }
        String token = randomHex(24);
        sessions.put(token, email);
        ex.getResponseHeaders().add("Set-Cookie", "session=" + token + "; Path=/; HttpOnly");
        sendJson(ex, 200, "{\"ok\":true,\"token\":\"" + token + "\",\"user\":{\"name\":\"" + esc(u.name) + "\",\"email\":\"" + esc(u.email) + "\"}}");
    }

    static void handleLogout(HttpExchange ex) throws IOException {
        String token = getCookie(ex, "session");
        if (token != null) sessions.remove(token);
        ex.getResponseHeaders().add("Set-Cookie", "session=; Path=/; Max-Age=0");
        sendJson(ex, 200, "{\"ok\":true}");
    }

    static String requireAuth(HttpExchange ex) throws IOException {
        String token = getCookie(ex, "session");
        String email = token == null ? null : sessions.get(token);
        if (email == null) {
            sendJson(ex, 401, "{\"ok\":false,\"error\":\"Not logged in.\"}");
        }
        return email;
    }

    static void handleAccount(HttpExchange ex) throws IOException {
        if (!"GET".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String email = requireAuth(ex);
        if (email == null) return;

        User u = usersByEmail.get(email);
        UserData data = accountData.getOrDefault(email, seedFor(u.name));

        StringBuilder sb = new StringBuilder();
        sb.append("{\"name\":\"").append(esc(u.name)).append("\",\"email\":\"").append(esc(u.email)).append("\",");

        sb.append("\"flights\":[");
        for (int i = 0; i < data.flights.size(); i++) {
            Flight f = data.flights.get(i);
            if (i > 0) sb.append(",");
            sb.append("{\"no\":\"").append(esc(f.no)).append("\",\"route\":\"").append(esc(f.route))
              .append("\",\"status\":\"").append(esc(f.status)).append("\",\"eta\":\"").append(esc(f.eta))
              .append("\",\"gate\":\"").append(esc(f.gate)).append("\",\"date\":\"").append(esc(f.date))
              .append("\",\"seat\":\"").append(esc(f.seat)).append("\"}");
        }
        sb.append("],\"bookings\":[");
        for (int i = 0; i < data.bookings.size(); i++) {
            Booking b = data.bookings.get(i);
            if (i > 0) sb.append(",");
            sb.append("{\"id\":\"").append(esc(b.id)).append("\",\"hotel\":\"").append(esc(b.hotel))
              .append("\",\"checkin\":\"").append(esc(b.checkin)).append("\",\"checkout\":\"").append(esc(b.checkout))
              .append("\",\"status\":\"").append(esc(b.status)).append("\",\"amount\":").append(b.amount).append("}");
        }
        sb.append("],\"receipts\":[");
        for (int i = 0; i < data.receipts.size(); i++) {
            Receipt r = data.receipts.get(i);
            if (i > 0) sb.append(",");
            sb.append("{\"id\":\"").append(esc(r.id)).append("\",\"item\":\"").append(esc(r.item))
              .append("\",\"date\":\"").append(esc(r.date)).append("\",\"method\":\"").append(esc(r.method))
              .append("\",\"amount\":").append(r.amount).append("}");
        }
        sb.append("]}");
        sendJson(ex, 200, sb.toString());
    }

    // ============ FLIGHT HANDLERS ============

    static List<FlightOffer> generateOffers(String source, String destination, String date) {
        List<FlightOffer> offers = new ArrayList<>();
        String route = source.toUpperCase() + " → " + destination.toUpperCase();
        String useDate = (date == null || date.isEmpty()) ? "2026-08-01" : date;
        String seedKey = source.toLowerCase() + "|" + destination.toLowerCase() + "|" + useDate;
        Random rnd = new Random(seedKey.hashCode());

        String[] statuses = {"ontime", "ontime", "delayed", "boarding"};
        int count = 3 + rnd.nextInt(3);

        for (int i = 0; i < count; i++) {
            int flightNum = 100 + rnd.nextInt(800);
            String no = "FB " + flightNum;
            String gate = "" + (char) ('A' + rnd.nextInt(4)) + (1 + rnd.nextInt(30));
            String status = statuses[rnd.nextInt(statuses.length)];
            String eta = status.equals("delayed") ? "Delayed " + (10 + rnd.nextInt(50)) + "m"
                    : status.equals("boarding") ? "Boarding" : "On time";
            int seats = 2 + rnd.nextInt(40);
            double price = 3500 + rnd.nextInt(6000);
            String id = "OFR-" + Math.abs((seedKey + i).hashCode());
            offers.add(new FlightOffer(id, no, route, useDate, gate, status, eta, seats, price));
        }
        return offers;
    }

    static void handleFlightSearch(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> body = parseJson(readBody(ex));
        String source = body.getOrDefault("source", "").trim();
        String destination = body.getOrDefault("destination", "").trim();
        String date = body.getOrDefault("date", "").trim();

        if (source.isEmpty() || destination.isEmpty()) {
            sendJson(ex, 400, "{\"error\":\"Source and destination are required.\"}");
            return;
        }

        List<FlightOffer> offers = generateOffers(source, destination, date);
        StringBuilder sb = new StringBuilder();
        sb.append("{\"flights\":[");
        for (int i = 0; i < offers.size(); i++) {
            FlightOffer f = offers.get(i);
            if (i > 0) sb.append(",");
            sb.append("{\"id\":\"").append(esc(f.id)).append("\",\"no\":\"").append(esc(f.no))
              .append("\",\"route\":\"").append(esc(f.route)).append("\",\"date\":\"").append(esc(f.date))
              .append("\",\"gate\":\"").append(esc(f.gate)).append("\",\"status\":\"").append(esc(f.status))
              .append("\",\"eta\":\"").append(esc(f.eta)).append("\",\"seats\":").append(f.seats)
              .append(",\"price\":").append(f.price).append("}");
        }
        sb.append("]}");
        sendJson(ex, 200, sb.toString());
    }

    static void handleFlightBook(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String email = requireAuth(ex);
        if (email == null) return;

        Map<String, String> body = parseJson(readBody(ex));
        String flightNo = body.getOrDefault("flightNo", body.getOrDefault("flightId", "")).trim();
        String route = body.getOrDefault("route", "").trim();
        String date = body.getOrDefault("date", "").trim();
        String gate = body.getOrDefault("gate", "").trim();
        String seatPreference = body.getOrDefault("seatPreference", "Any").trim();
        int passengers = parseIntSafe(body.getOrDefault("passengers", "1"), 1);
        double totalAmount = parseDoubleSafe(body.getOrDefault("totalAmount", "0"), 0);

        if (flightNo.isEmpty()) {
            sendJson(ex, 400, "{\"ok\":false,\"error\":\"Missing flight details — please search again.\"}");
            return;
        }

        UserData data = accountData.computeIfAbsent(email, k -> new UserData());
        Flight booked = new Flight(flightNo, route.isEmpty() ? "—" : route, "ontime", "On time",
                gate.isEmpty() ? "TBD" : gate, date.isEmpty() ? "TBD" : date, seatPreference);
        booked.price = totalAmount;
        data.flights.add(booked);

        data.receipts.add(new Receipt("RCPT-" + randomHex(4).toUpperCase(),
                "Flight " + flightNo + " · " + route + " · " + passengers + " pax",
                today(), "UPI", totalAmount));

        sendJson(ex, 200, "{\"ok\":true,\"message\":\"Flight booked successfully.\"}");
    }

    static void handleFlightCancel(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String email = requireAuth(ex);
        if (email == null) return;

        Map<String, String> body = parseJson(readBody(ex));
        String flightNo = body.getOrDefault("flightNo", "").trim();

        UserData data = accountData.get(email);
        if (data == null) {
            sendJson(ex, 404, "{\"ok\":false,\"error\":\"No account data found.\"}");
            return;
        }

        Flight target = null;
        for (Flight f : data.flights) {
            if (f.no.equals(flightNo)) { target = f; break; }
        }
        if (target == null) {
            sendJson(ex, 404, "{\"ok\":false,\"error\":\"Flight not found.\"}");
            return;
        }

        data.flights.remove(target);
        data.receipts.add(new Receipt("RCPT-" + randomHex(4).toUpperCase(),
                "Cancelled: Flight " + target.no, today(), "Refund", target.price));

        sendJson(ex, 200, "{\"ok\":true,\"message\":\"Flight cancelled.\"}");
    }

    static void handleFlightTrack(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> body = parseJson(readBody(ex));
        String flightNo = body.getOrDefault("flightNo", "").trim();
        if (flightNo.isEmpty()) {
            sendJson(ex, 400, "{\"ok\":false,\"error\":\"Enter a flight number to track.\"}");
            return;
        }

        String key = flightNo.toLowerCase().replaceAll("\\s+", "");
        Random rnd = new Random(key.hashCode());
        String[] cityPairs = {"DEL → BOM", "BLR → GOI", "BOM → DXB", "HYD → DEL", "MAA → CCU", "PNQ → JAI"};
        String[] statuses = {"ontime", "delayed", "boarding"};
        String route = cityPairs[rnd.nextInt(cityPairs.length)];
        String status = statuses[rnd.nextInt(statuses.length)];
        String gate = "" + (char) ('A' + rnd.nextInt(4)) + (1 + rnd.nextInt(30));
        String eta = status.equals("delayed") ? "Delayed " + (10 + rnd.nextInt(50)) + "m"
                : status.equals("boarding") ? "Boarding" : "On time";
        String reason = status.equals("delayed") ? "Air traffic congestion on route. Revised departure shortly." : "";

        String json = "{\"ok\":true,\"flight\":{\"no\":\"" + esc(flightNo.toUpperCase()) + "\",\"route\":\"" + esc(route)
                + "\",\"status\":\"" + esc(status) + "\",\"eta\":\"" + esc(eta) + "\",\"gate\":\"" + esc(gate)
                + "\",\"date\":\"" + esc(today()) + "\",\"reason\":\"" + esc(reason) + "\"}}";
        sendJson(ex, 200, json);
    }

    static void handleFlightTrackAdd(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String email = requireAuth(ex);
        if (email == null) return;

        Map<String, String> body = parseJson(readBody(ex));
        String no = body.getOrDefault("no", "").trim();
        String route = body.getOrDefault("route", "—").trim();
        String status = body.getOrDefault("status", "ontime").trim();
        String eta = body.getOrDefault("eta", "On time").trim();
        String gate = body.getOrDefault("gate", "TBD").trim();
        String date = body.getOrDefault("date", today()).trim();

        if (no.isEmpty()) {
            sendJson(ex, 400, "{\"ok\":false,\"error\":\"Missing flight number.\"}");
            return;
        }

        UserData data = accountData.computeIfAbsent(email, k -> new UserData());
        for (Flight f : data.flights) {
            if (f.no.equalsIgnoreCase(no)) {
                sendJson(ex, 200, "{\"ok\":true,\"message\":\"Already tracking this flight.\"}");
                return;
            }
        }
        Flight tracked = new Flight(no, route, status, eta, gate, date, "—");
        data.flights.add(tracked);
        sendJson(ex, 200, "{\"ok\":true,\"message\":\"Now tracking " + esc(no) + ".\"}");
    }

    // ============ ROOM HANDLERS ============

    static void handleRoomSearch(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> body = parseJson(readBody(ex));
        String city = body.getOrDefault("city", "").trim();

        if (city.isEmpty()) {
            sendJson(ex, 400, "{\"error\":\"City is required.\"}");
            return;
        }

        List<RoomOffer> results = new ArrayList<>();
        String cityLower = city.toLowerCase();
        for (RoomOffer room : AVAILABLE_ROOMS) {
            if (room.city.toLowerCase().contains(cityLower)) {
                results.add(room);
            }
        }
        if (results.isEmpty()) {
            results.addAll(AVAILABLE_ROOMS);
        }

        StringBuilder sb = new StringBuilder();
        sb.append("{\"rooms\":[");
        for (int i = 0; i < results.size(); i++) {
            RoomOffer r = results.get(i);
            if (i > 0) sb.append(",");
            sb.append("{\"id\":\"").append(esc(r.id)).append("\",\"hotel\":\"").append(esc(r.hotel))
              .append("\",\"city\":\"").append(esc(r.city)).append("\",\"roomType\":\"").append(esc(r.roomType))
              .append("\",\"desc\":\"").append(esc(r.desc)).append("\",\"image\":\"").append(esc(r.image))
              .append("\",\"price\":").append(r.price).append("}");
        }
        sb.append("]}");
        sendJson(ex, 200, sb.toString());
    }

    static void handleRoomBook(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String email = requireAuth(ex);
        if (email == null) return;

        Map<String, String> body = parseJson(readBody(ex));
        String hotel = body.getOrDefault("hotel", "").trim();
        String roomType = body.getOrDefault("roomType", "").trim();
        String checkin = body.getOrDefault("checkin", "").trim();
        String checkout = body.getOrDefault("checkout", "").trim();
        double amount = parseDoubleSafe(body.getOrDefault("amount", "0"), 0);

        if (hotel.isEmpty()) {
            sendJson(ex, 400, "{\"ok\":false,\"error\":\"Missing room details — please search again.\"}");
            return;
        }

        UserData data = accountData.computeIfAbsent(email, k -> new UserData());
        String bookingId = "BK-" + (1000 + new Random().nextInt(9000));
        Booking booking = new Booking(bookingId, hotel + " — " + roomType,
                checkin.isEmpty() ? today() : checkin, checkout.isEmpty() ? today() : checkout, "confirmed", amount);
        data.bookings.add(booking);

        data.receipts.add(new Receipt("RCPT-" + randomHex(4).toUpperCase(),
                hotel + " · " + roomType, today(), "UPI", amount));

        sendJson(ex, 200, "{\"ok\":true,\"message\":\"Room booked successfully.\",\"bookingId\":\"" + esc(bookingId) + "\"}");
    }

    static void handleBookingCancel(HttpExchange ex) throws IOException {
        if (!"POST".equalsIgnoreCase(ex.getRequestMethod())) {
            sendJson(ex, 405, "{\"error\":\"Method not allowed\"}");
            return;
        }
        String email = requireAuth(ex);
        if (email == null) return;

        Map<String, String> body = parseJson(readBody(ex));
        String bookingId = body.getOrDefault("bookingId", "").trim();

        UserData data = accountData.get(email);
        if (data == null) {
            sendJson(ex, 404, "{\"ok\":false,\"error\":\"No account data found.\"}");
            return;
        }

        Booking target = null;
        for (Booking b : data.bookings) {
            if (b.id.equals(bookingId)) { target = b; break; }
        }
        if (target == null) {
            sendJson(ex, 404, "{\"ok\":false,\"error\":\"Booking not found.\"}");
            return;
        }

        target.status = "cancelled";
        data.receipts.add(new Receipt("RCPT-" + randomHex(4).toUpperCase(),
                "Cancelled: " + target.hotel, today(), "Refund", target.amount));

        sendJson(ex, 200, "{\"ok\":true,\"message\":\"Booking cancelled.\"}");
    }

    // ============ STATIC FILE HANDLER ============

    static void handleStatic(HttpExchange ex) throws IOException {
        String reqPath = ex.getRequestURI().getPath();
        if (reqPath.equals("/")) reqPath = "/index.html";

        Path file = PUBLIC_DIR.resolve(reqPath.substring(1)).normalize();
        if (!file.startsWith(PUBLIC_DIR) || !Files.exists(file) || Files.isDirectory(file)) {
            byte[] nf = "404 Not Found".getBytes(StandardCharsets.UTF_8);
            ex.sendResponseHeaders(404, nf.length);
            try (OutputStream os = ex.getResponseBody()) { os.write(nf); }
            return;
        }
        byte[] bytes = Files.readAllBytes(file);
        ex.getResponseHeaders().add("Content-Type", contentType(file.toString()));
        ex.sendResponseHeaders(200, bytes.length);
        try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
    }

    static String contentType(String name) {
        if (name.endsWith(".html")) return "text/html; charset=utf-8";
        if (name.endsWith(".css")) return "text/css; charset=utf-8";
        if (name.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
        return "application/octet-stream";
    }

    // ============ UTILITY HELPERS ============

    static String readBody(HttpExchange ex) throws IOException {
        try (InputStream is = ex.getRequestBody()) {
            return new String(is.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    static void sendJson(HttpExchange ex, int code, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(code, bytes.length);
        try (OutputStream os = ex.getResponseBody()) { os.write(bytes); }
    }

    static String getCookie(HttpExchange ex, String name) {
        java.util.List<String> headers = ex.getRequestHeaders().get("Cookie");
        if (headers == null) return null;
        for (String header : headers) {
            for (String part : header.split(";")) {
                String[] kv = part.trim().split("=", 2);
                if (kv.length == 2 && kv[0].equals(name)) return kv[1];
            }
        }
        return null;
    }

    static String today() {
        return LocalDate.now().toString();
    }

    static int parseIntSafe(String s, int def) {
        try {
            return Integer.parseInt(s.trim());
        } catch (Exception e) {
            return def;
        }
    }

    static double parseDoubleSafe(String s, double def) {
        try {
            return Double.parseDouble(s.trim());
        } catch (Exception e) {
            return def;
        }
    }

    static String esc(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace("\"", "\\\"");
    }

    static Map<String, String> parseJson(String body) {
        Map<String, String> map = new HashMap<>();
        if (body == null || body.trim().isEmpty()) {
            return map;
        }

        String json = body.trim();
        if (json.startsWith("{")) {
            json = json.substring(1);
        }
        if (json.endsWith("}")) {
            json = json.substring(0, json.length() - 1);
        }

        String[] pairs = json.split(",");
        for (String pair : pairs) {
            String[] kv = pair.split(":", 2);
            if (kv.length != 2) continue;

            String key = kv[0].trim();
            String value = kv[1].trim();

            if (key.startsWith("\"") && key.endsWith("\"")) {
                key = key.substring(1, key.length() - 1);
            }
            if (value.startsWith("\"") && value.endsWith("\"")) {
                value = value.substring(1, value.length() - 1);
            }

            map.put(key, value);
        }
        return map;
    }

    static String randomHex(int bytes) {
        byte[] data = new byte[bytes];
        new SecureRandom().nextBytes(data);
        StringBuilder sb = new StringBuilder();
        for (byte b : data) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}