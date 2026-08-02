MakeMyTripe — how to run
=======================

Folder layout (keep it exactly like this):

  Tripe/
    Server.java
    public/            <- website files (already here)
    out/               <- compiled .class files land here after you build
    users.txt          <- created automatically the first time you run it

HOW TO RUN (Windows, Command Prompt or PowerShell):

  1. Open a terminal INSIDE the Tripe folder itself, e.g.:
       cd C:\Users\Lenovo\Downloads\Tripe

  2. Compile:
       javac -d out Server.java

  3. Run:
       java -cp out Server

  4. You should see:
       MakeMyTripe server running at http://localhost:8080

  5. Open your browser and go to:
       http://localhost:8080

     IMPORTANT: always open it through this http://localhost:8080 address.
     Do NOT double-click login.html / dashboard.html / index.html directly
     from File Explorer — the browser blocks the login/dashboard API calls
     when the page is opened as a plain file (file://), which is the most
     common reason the site looks "broken" even though the server is running.

Demo login: demo@farebound.app / demo1234

WHAT WAS FIXED / ADDED
-----------------------
- The dashboard/login pages call an API for booking flights (/api/flights/search,
  /api/flights/book, /api/flights/cancel, /api/bookings/cancel) that the Java
  server never actually implemented — that's why cancel/booking buttons failed
  silently. All four endpoints are now implemented in Server.java.
- Login/registration responses now return the "token" and "user" fields the
  frontend already expected (they were missing before).
- New: "Book a flight" panel on the dashboard — search by source, destination,
  date and passenger count, see a few real flight offers with live pricing,
  and book one with a seat preference. Booked flights show up immediately in
  "Tracked flights" and a payment receipt is added automatically.
- Cancelling a tracked flight or a hotel booking now actually works end to end
  and adds a "Refund" receipt.
