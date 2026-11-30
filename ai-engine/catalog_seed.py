"""
catalog_seed.py - Curated Starter Catalog of Sellable DIY CAD Projects, Deskbots & 3D Models.

Compiles genuine multi-part parametric CAD models (.glb, .stl, .step) and rendered
Blue-Sky isometric thumbnails from runnable CadQuery scripts, paired with complete
component BOMs, wiring guides, build steps, and runnable microcontroller firmware.
"""

import logging
import os
import textwrap
from typing import Any, Dict, List, Optional, Tuple

import cadquery as cq
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
import numpy as np
import trimesh

logger = logging.getLogger("3dme.catalog.seed")


# Distinct RGBA visual colors for multi-part GLB previews (shell + accents + back/lid)
PART_COLORS: Dict[str, List[int]] = {
    "front_shell": [30, 58, 95, 255],
    "body": [30, 58, 95, 255],
    "housing": [30, 58, 95, 255],
    "switch_plate": [56, 189, 248, 255],
    "back_cover": [21, 39, 68, 255],
    "base": [21, 39, 68, 255],
    "bottom_tray": [21, 39, 68, 255],
    "clamp_body": [30, 58, 95, 255],
    "knob": [56, 189, 248, 255],
    "thumbscrew": [56, 189, 248, 255],
    "diffuser": [186, 230, 253, 240],
    "louver_lid": [56, 189, 248, 255],
    "fan_shroud": [56, 189, 248, 255],
    "stand": [14, 165, 233, 255],
    "ears": [56, 189, 248, 255],
    "horns": [248, 250, 252, 255],
    "bezel": [71, 85, 105, 255],
    "keyring": [249, 115, 22, 255],
}


SEED_PROJECTS: List[Dict[str, Any]] = [
    {
        "slug": "nekobot-mini-oled-companion",
        "title": "NekoBot Mini — Cat-Eared OLED Desk Companion",
        "tagline": "Animated kawaii OLED face, cat ears, wave arms & rear USB-C in a snap-together deskbot enclosure.",
        "description": (
            "A beginner-friendly ESP32 desk companion with an expressive 0.96-inch SSD1306 OLED face, "
            "cantilever cat ears, side wave-arm recesses, and a rear USB-C cutout. Includes two-piece printable "
            "front shell + interlocking back cover, full CadQuery parametric source code, and runnable animated Arduino firmware."
        ),
        "category": "deskbot",
        "price_usd": 19.00,
        "difficulty": "Beginner",
        "estimated_build_time": "45 mins",
        "print_time": "2h 50m",
        "filament_grams": 58,
        "is_published": True,
        "is_featured": True,
        "tags": ["ESP32", "OLED", "Deskbot", "Cat Ears", "USB-C", "Servo"],
        "components": [
            {
                "name": "ESP32 DevKit V1 (30-pin)",
                "category": "MCU",
                "qty": 1,
                "spec": "51.5 × 28.5 × 13.0 mm",
                "pinout": "GPIO21(SDA), GPIO22(SCL), GPIO13(Servo), 3V3, GND",
            },
            {
                "name": "0.96\" OLED SSD1306 I2C (128×64)",
                "category": "Display",
                "qty": 1,
                "spec": "27.3 × 27.8 × 4.0 mm PCB (I2C 0x3C)",
                "pinout": "VCC→3V3, GND→GND, SDA→GPIO21, SCL→GPIO22",
            },
            {
                "name": "SG90 Micro Servo",
                "category": "Actuator",
                "qty": 1,
                "spec": "23 × 12.2 × 29 mm (arm wave)",
                "pinout": "SIG→GPIO13, VCC→VIN(5V), GND→GND",
            },
            {
                "name": "USB-C Female Breakout Board",
                "category": "Power",
                "qty": 1,
                "spec": "21 × 12 × 4 mm (5V power input)",
                "pinout": "VBUS→VIN, GND→GND",
            },
            {
                "name": "M2 × 6 mm Self-Tapping Screws",
                "category": "Fastener",
                "qty": 4,
                "spec": "Rear cover & OLED retainer lugs",
            },
        ],
        "wiring_notes": (
            "OLED I2C: SDA -> GPIO 21 | SCL -> GPIO 22 | VCC -> 3.3V | GND -> GND.\n"
            "Right Wave Servo (SG90): Signal -> GPIO 13 | Red -> 5V (VIN / USB-C VBUS) | Brown -> GND.\n"
            "Capacitive Touch Greeting Pin (optional copper pad): GPIO 4 (T0)."
        ),
        "build_steps": [
            {"step": 1, "title": "Print Front Shell & Back Cover", "detail": "Print face-up at 0.20 mm layer height, 20% gyroid infill, 3 perimeters. No supports needed for the front bezel window."},
            {"step": 2, "title": "Seat the 0.96\" OLED", "detail": "Drop the SSD1306 OLED into the recessed front pocket against the side retaining rails and tack corners with hot glue or M2 screws."},
            {"step": 3, "title": "Wire ESP32 + USB-C Breakout", "detail": "Solder short silicone jumper wires between ESP32 GPIO21/22 and OLED, route USB-C breakout into the rear bottom pill slot."},
            {"step": 4, "title": "Flash Firmware & Snap Shut", "detail": "Upload nekobot_mini.ino via Arduino IDE (ESP32 Dev Module), test blinking eye animation, and snap the interlocking back cover shut."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # NekoBot Mini - Parametric Cat-Eared Desk Companion
            W, D, H = 92.0, 48.0, 74.0
            WALL = 2.4

            shell = cad_kit.rounded_shell(outer=(W, D, H), wall=WALL, radius=10.0)
            # Mirrored cat ears on top crown
            shell = cad_kit.cone_appendage(
                shell, base_r=11.0, tip_r=2.0, height=20.0,
                position=(25.0, 0.0, H / 2.0 - 2.0), rotation=(0, 8, 0), mirror=True
            )
            # Tactile stubby arms
            shell = cad_kit.capsule_appendage(
                shell, radius=5.2, length=15.0,
                position=(W / 2.0 - 2.0, 0.0, -6.0), rotation=(0, 72, 0), mirror=True
            )
            # 0.96" OLED pocket on front (+Y) and USB-C cutout on rear (<Y)
            shell = cad_kit.display_pocket(
                shell, display_size=(27.3, 27.8, 4.0), active_area=(23.5, 13.5),
                ledge=1.5, offset_x=0.0, offset_z=4.0, face=">Y"
            )
            shell = cad_kit.usb_c_cutout(shell, face="<Y", x=0.0, z=-H / 2.0 + 10.0)

            front_shell, back_cover = cad_kit.split_shell(shell, axis="y", lip_clearance=0.22)
            parts = {"front_shell": front_shell, "back_cover": back_cover}
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // NekoBot Mini - ESP32 + 0.96" SSD1306 Animated Eyes + Wave Servo
            #include <Wire.h>
            #include <Adafruit_GFX.h>
            #include <Adafruit_SSD1306.h>
            #include <ESP32Servo.h>

            #define SCREEN_WIDTH 128
            #define SCREEN_HEIGHT 64
            #define OLED_RESET -1
            #define SERVO_PIN 13
            #define TOUCH_PIN 4

            Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
            Servo armServo;
            unsigned long lastBlink = 0;

            void drawEyes(int eyeHeight, int offsetX, bool happy = false) {
              display.clearDisplay();
              int lx = 40 + offsetX;
              int rx = 88 + offsetX;
              if (happy) {
                display.fillCircle(lx, 34, 14, SSD1306_WHITE);
                display.fillCircle(lx, 39, 14, SSD1306_BLACK);
                display.fillCircle(rx, 34, 14, SSD1306_WHITE);
                display.fillCircle(rx, 39, 14, SSD1306_BLACK);
              } else {
                display.fillRoundRect(lx - 13, 32 - eyeHeight / 2, 26, eyeHeight, 6, SSD1306_WHITE);
                display.fillRoundRect(rx - 13, 32 - eyeHeight / 2, 26, eyeHeight, 6, SSD1306_WHITE);
              }
              display.display();
            }

            void setup() {
              Serial.begin(115200);
              Wire.begin(21, 22);
              display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
              armServo.attach(SERVO_PIN);
              armServo.write(90);
              drawEyes(28, 0);
            }

            void loop() {
              if (touchRead(TOUCH_PIN) < 35) {
                drawEyes(28, 0, true);
                for (int a = 70; a <= 120; a += 10) { armServo.write(a); delay(60); }
                armServo.write(90);
                delay(450);
              }
              if (millis() - lastBlink > 3200) {
                drawEyes(4, 0);
                delay(110);
                drawEyes(28, random(-6, 7));
                lastBlink = millis();
              }
            }
        """),
    },
    {
        "slug": "nekodisplay-34-smart-hub",
        "title": "NekoDisplay 3.4\" — ESP32 + Battery Cat Desk Hub",
        "tagline": "Custom cat-themed 3.4\" TFT/IPS + ESP32 + 18650 enclosure with rear USB-C charge cutout & angled base.",
        "description": (
            "Designed for portable IoT dashboards and desk pets: fits a 3.4-inch color TFT/IPS module cleanly "
            "inside a 15° ergonomic bezel, with internal space for an ESP32 DevKit and an 18650 Li-Ion battery cell, "
            "mirrored cat ears on top, and a side/rear USB-C charging port."
        ),
        "category": "deskbot",
        "price_usd": 24.00,
        "difficulty": "Intermediate",
        "estimated_build_time": "1h 15m",
        "print_time": "4h 10m",
        "filament_grams": 96,
        "is_published": True,
        "is_featured": True,
        "tags": ["3.4\" Display", "ESP32", "18650 Battery", "Cat Theme", "USB-C", "Wi-Fi Clock"],
        "components": [
            {
                "name": "3.4\" IPS/TFT Display Module",
                "category": "Display",
                "qty": 1,
                "spec": "82.0 × 56.0 × 6.5 mm PCB (73 × 49 mm viewing window)",
                "pinout": "SPI: MOSI→23, SCLK→18, CS→5, DC→16, RST→17, BL→4",
            },
            {
                "name": "ESP32 DevKit V1",
                "category": "MCU",
                "qty": 1,
                "spec": "51.5 × 28.5 × 13.0 mm",
            },
            {
                "name": "18650 Li-Ion Cell + TP4056 Charger",
                "category": "Power",
                "qty": 1,
                "spec": "65.0 × 18.4 × 18.4 mm cylindrical cell",
            },
            {
                "name": "USB-C Charge Port Breakout",
                "category": "Power",
                "qty": 1,
                "spec": "Rear port cutout 9.6 × 3.8 mm pill",
            },
            {
                "name": "M3 × 5 mm Brass Heat-Set Inserts",
                "category": "Fastener",
                "qty": 4,
                "spec": "Corner shell closure",
            },
        ],
        "wiring_notes": (
            "Display SPI Bus: SCK -> GPIO 18 | MOSI -> GPIO 23 | CS -> GPIO 5 | DC -> GPIO 16 | RST -> GPIO 17 | BLK -> GPIO 4.\n"
            "TP4056 B+/B- -> 18650 cell | OUT+/OUT- -> slide switch -> ESP32 VIN & GND.\n"
            "USB-C breakout wired directly to TP4056 IN+ / IN-."
        ),
        "build_steps": [
            {"step": 1, "title": "Insert Brass Heat-Set Threaded Bosses", "detail": "Press 4× M3 heat-set inserts into the rear cover boss columns with a 210°C soldering iron."},
            {"step": 2, "title": "Mount 3.4\" Display Panel", "detail": "Align the active window (73 × 49 mm) inside the front shell bezel rails and secure with Kapton tape or M2 screws."},
            {"step": 3, "title": "Seat 18650 Cell & ESP32", "detail": "Place insulated 18650 holder in the lower cavity, wire TP4056 USB-C board at the rear cutout, and tuck ESP32 behind the display."},
            {"step": 4, "title": "Flash Wi-Fi Hub Firmware", "detail": "Set your Wi-Fi SSID/password and city coordinates in nekodisplay_hub.ino and flash via USB."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # NekoDisplay 3.4" - Cat-Themed TFT + ESP32 + 18650 Desk Enclosure
            W, D, H = 108.0, 56.0, 84.0
            WALL = 2.6

            shell = cad_kit.rounded_shell(outer=(W, D, H), wall=WALL, radius=11.0)
            # Signature cat ears on top
            shell = cad_kit.cone_appendage(
                shell, base_r=12.5, tip_r=2.2, height=22.0,
                position=(31.0, 0.0, H / 2.0 - 2.2), rotation=(0, 9, 0), mirror=True
            )
            # 3.4" display front opening + USB-C & ventilation slots
            shell = cad_kit.display_pocket(
                shell, display_size=(82.0, 56.0, 6.5), active_area=(73.0, 49.0),
                ledge=1.8, offset_x=0.0, offset_z=2.0, face=">Y"
            )
            shell = cad_kit.usb_c_cutout(shell, face="<Y", x=0.0, z=-H / 2.0 + 11.0)
            shell = cad_kit.vent_slots(shell, face="<Y", count=4, slot_w=24.0, slot_h=2.0, pitch=5.0, z=14.0)

            front_shell, back_cover = cad_kit.split_shell(shell, axis="y", lip_clearance=0.22)
            parts = {"front_shell": front_shell, "back_cover": back_cover}
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // NekoDisplay 3.4" - ESP32 Wi-Fi NTP Clock & Status Hub
            #include <WiFi.h>
            #include <time.h>
            #include <TFT_eSPI.h>

            const char* ssid = "YOUR_WIFI_SSID";
            const char* password = "YOUR_WIFI_PASSWORD";
            TFT_eSPI tft = TFT_eSPI();

            void setup() {
              Serial.begin(115200);
              tft.init();
              tft.setRotation(1);
              tft.fillScreen(0x038A); // Deep sky navy
              tft.setTextColor(TFT_WHITE, 0x038A);
              tft.drawString("NekoDisplay 3.4 Connecting...", 20, 110, 2);

              WiFi.begin(ssid, password);
              while (WiFi.status() != WL_CONNECTED) delay(300);
              configTime(0, 0, "pool.ntp.org");
              tft.fillScreen(0x038A);
            }

            void loop() {
              struct tm timeinfo;
              if (getLocalTime(&timeinfo)) {
                char buf[16];
                strftime(buf, sizeof(buf), "%H:%M:%S", &timeinfo);
                tft.setTextColor(0x3DFB, 0x038A); // Sky cyan accent
                tft.drawString(buf, 48, 85, 6);
                tft.setTextColor(TFT_WHITE, 0x038A);
                tft.drawString("ESP32 + 18650 Desk Hub Online", 42, 165, 2);
              }
              delay(500);
            }
        """),
    },
    {
        "slug": "focuspomo-oled-rotary-timer",
        "title": "FocusPomo — Rotary OLED Pomodoro Desk Timer",
        "tagline": "Ergonomic slanted desk console with EC11 rotary encoder knob, OLED countdown bar & buzzer.",
        "description": (
            "A tactile mechanical Pomodoro timer engineered for desk focus sessions. Twist the custom knurled rotary knob "
            "to dial 5–60 minute focus intervals, click to start/pause, and hear a gentle piezo chime at break time."
        ),
        "category": "deskbot",
        "price_usd": 16.00,
        "difficulty": "Beginner",
        "estimated_build_time": "35 mins",
        "print_time": "2h 15m",
        "filament_grams": 49,
        "is_published": True,
        "is_featured": True,
        "tags": ["Pomodoro", "EC11 Encoder", "OLED", "ESP32-C3", "Rotary Knob"],
        "components": [
            {
                "name": "ESP32-C3 SuperMini (or ESP32 DevKit)",
                "category": "MCU",
                "qty": 1,
                "spec": "22.5 × 18 × 4 mm",
            },
            {
                "name": "EC11 Rotary Encoder with Push Switch",
                "category": "Input",
                "qty": 1,
                "spec": "15 mm D-shaft (6 mm dia)",
                "pinout": "CLK→GPIO6, DT→GPIO7, SW→GPIO8",
            },
            {
                "name": "0.96\" OLED SSD1306",
                "category": "Display",
                "qty": 1,
                "spec": "27.3 × 27.8 × 4.0 mm",
                "pinout": "SDA→GPIO4, SCL→GPIO5",
            },
            {
                "name": "5V Passive Piezo Buzzer",
                "category": "Audio",
                "qty": 1,
                "spec": "12 mm dia × 9 mm",
                "pinout": "+→GPIO10, -→GND",
            },
        ],
        "wiring_notes": (
            "ESP32-C3 Pins: OLED SDA->GPIO4, SCL->GPIO5 | EC11 CLK->GPIO6, DT->GPIO7, SW->GPIO8 | Buzzer->GPIO10."
        ),
        "build_steps": [
            {"step": 1, "title": "Print Body & Knurled Knob", "detail": "Print the sloped housing upright and press-fit the D-shaft rotary knob onto the EC11 encoder shaft."},
            {"step": 2, "title": "Mount Encoder & OLED", "detail": "Fasten EC11 using its M7 panel nut, drop OLED behind the front bezel, and wire to ESP32-C3."},
            {"step": 3, "title": "Upload Pomodoro Sketch", "detail": "Flash focuspomo.ino and test twist + push button countdown."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # FocusPomo - Sloped OLED Timer Console + Knurled Knob
            body = cad_kit.rounded_shell(outer=(78.0, 56.0, 44.0), wall=2.4, radius=7.0)
            body = cad_kit.display_pocket(
                body, display_size=(27.3, 27.8, 4.0), active_area=(23.5, 13.5),
                ledge=1.4, offset_x=-14.0, offset_z=2.0, face=">Y"
            )
            # EC11 panel mount hole on right of front face + USB-C port in back
            body = cad_kit.window(body, face=">Y", w=7.6, h=7.6, radius=3.7, x=18.0, z=0.0)
            body = cad_kit.usb_c_cutout(body, face="<Y", x=0.0, z=-10.0)

            knob = (
                cq.Workplane("XZ")
                .circle(13.5).extrude(14.0)
                .faces(">Y").workplane().hole(6.2, depth=10.5)
                .translate((18.0, 31.0, 0.0))
            )
            parts = {"housing": body, "knob": knob}
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // FocusPomo - Rotary Encoder Pomodoro Timer
            #include <Wire.h>
            #include <Adafruit_GFX.h>
            #include <Adafruit_SSD1306.h>

            #define CLK_PIN 6
            #define DT_PIN  7
            #define SW_PIN  8
            #define BUZ_PIN 10

            Adafruit_SSD1306 oled(128, 64, &Wire, -1);
            int focusMinutes = 25;
            long remainingSec = 25 * 60;
            bool running = false;
            int lastClk = HIGH;
            unsigned long lastTick = 0;

            void beep(int freq, int ms) { tone(BUZ_PIN, freq, ms); }

            void renderUI() {
              oled.clearDisplay();
              oled.setTextSize(1);
              oled.setTextColor(SSD1306_WHITE);
              oled.setCursor(4, 4);
              oled.println(running ? "FOCUSING" : "SET TIMER");
              oled.setTextSize(3);
              oled.setCursor(18, 22);
              oled.printf("%02ld:%02ld", remainingSec / 60, remainingSec % 60);
              oled.display();
            }

            void setup() {
              pinMode(CLK_PIN, INPUT_PULLUP);
              pinMode(DT_PIN, INPUT_PULLUP);
              pinMode(SW_PIN, INPUT_PULLUP);
              Wire.begin(4, 5);
              oled.begin(SSD1306_SWITCHCAPVCC, 0x3C);
              lastClk = digitalRead(CLK_PIN);
              renderUI();
            }

            void loop() {
              int clk = digitalRead(CLK_PIN);
              if (!running && clk != lastClk && clk == LOW) {
                focusMinutes = constrain(focusMinutes + (digitalRead(DT_PIN) != clk ? 5 : -5), 5, 60);
                remainingSec = focusMinutes * 60L;
                renderUI();
              }
              lastClk = clk;

              if (digitalRead(SW_PIN) == LOW) {
                running = !running;
                beep(running ? 880 : 520, 70);
                renderUI();
                delay(250);
              }
              if (running && millis() - lastTick >= 1000) {
                lastTick = millis();
                if (--remainingSec <= 0) {
                  running = false;
                  beep(1046, 300);
                  remainingSec = focusMinutes * 60L;
                }
                renderUI();
              }
            }
        """),
    },
    {
        "slug": "pixelorb-neopixel-lamp",
        "title": "PixelOrb — Sound-Reactive NeoPixel Diffuser Lamp",
        "tagline": "Translucent-ready fluted cylinder shade over an ESP32 + 16-LED WS2812B ring base.",
        "description": (
            "Modern desk accent light combining a ribbed vase-friendly diffuser dome with a weighted electronics plinth "
            "featuring a 45 mm WS2812B NeoPixel ring seat, MEMS microphone port, and rear USB-C channel."
        ),
        "category": "3d_model",
        "price_usd": 14.00,
        "difficulty": "Beginner",
        "estimated_build_time": "30 mins",
        "print_time": "3h 30m",
        "filament_grams": 74,
        "is_published": True,
        "is_featured": False,
        "tags": ["Lamp", "WS2812B", "NeoPixel", "Sound Reactive", "ESP32"],
        "components": [
            {"name": "ESP32 DevKit V1", "category": "MCU", "qty": 1, "spec": "51.5 × 28.5 × 13 mm"},
            {"name": "16-LED WS2812B Ring (45 mm OD)", "category": "LED", "qty": 1, "spec": "45 mm OD × 31 mm ID", "pinout": "DI→GPIO14, 5V→VBUS, GND→GND"},
            {"name": "MAX4466 / INMP441 Mic Module", "category": "Sensor", "qty": 1, "spec": "Sound reactive input", "pinout": "OUT→GPIO34"},
            {"name": "USB-C Breakout Board", "category": "Power", "qty": 1, "spec": "5V 2A power input"},
        ],
        "wiring_notes": "WS2812B DIN -> GPIO 14 (with 330 ohm resistor), 5V -> USB-C VBUS + 1000uF cap. Analog Mic -> GPIO 34.",
        "build_steps": [
            {"step": 1, "title": "Print Fluted Shade in White PLA", "detail": "Use Matte White or Natural Translucent PLA with 2 walls and 0% infill for smooth LED diffusion."},
            {"step": 2, "title": "Wire NeoPixel Ring in Base", "detail": "Solder 3 leads to the 16-LED ring, place the ring flat on the internal ledge, and snap diffuser dome on top."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # PixelOrb - Fluted Lamp Shade + Electronics Base
            base = (
                cq.Workplane("XY")
                .circle(34.0).extrude(22.0)
                .faces(">Z").workplane().hole(58.0, depth=17.0)
            )
            base = cad_kit.usb_c_cutout(base, face="<Y", x=0.0, z=-4.0)

            diffuser = (
                cq.Workplane("XY")
                .circle(28.5).extrude(72.0)
                .faces(">Z").workplane().hole(51.0, depth=69.5)
                .translate((0, 0, 20.0))
            )
            parts = {"base": base, "diffuser": diffuser}
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // PixelOrb - FastLED Sky Breeze + Audio Beat Pulse
            #include <FastLED.h>

            #define LED_PIN 14
            #define NUM_LEDS 16
            #define MIC_PIN 34

            CRGB leds[NUM_LEDS];
            uint8_t hue = 135;

            void setup() {
              FastLED.addLeds<WS2812B, LED_PIN, GRB>(leds, NUM_LEDS);
              FastLED.setBrightness(140);
            }

            void loop() {
              int audio = abs(analogRead(MIC_PIN) - 1850);
              uint8_t val = constrain(map(audio, 20, 600, 90, 255), 90, 255);
              for (int i = 0; i < NUM_LEDS; i++) {
                leds[i] = CHSV(hue + i * 6, 200, val);
              }
              FastLED.show();
              EVERY_N_MILLISECONDS(45) { hue++; }
              delay(15);
            }
        """),
    },
    {
        "slug": "macrodeck-4plus1-oled",
        "title": "MacroDeck 4+1 — OLED Mechanical Macropad",
        "tagline": "7° ergonomic 4-switch Cherry MX + rotary encoder + OLED layer badge DIY macropad.",
        "description": (
            "Precision 14×14 mm Cherry MX switch plate and sloped housing with room for a rotary media knob, "
            "top OLED layer display, and RP2040-Zero USB-C microcontroller."
        ),
        "category": "cad_project",
        "price_usd": 18.00,
        "difficulty": "Intermediate",
        "estimated_build_time": "1h",
        "print_time": "2h 05m",
        "filament_grams": 54,
        "is_published": True,
        "is_featured": False,
        "tags": ["Macropad", "Cherry MX", "RP2040", "OLED", "USB HID"],
        "components": [
            {"name": "RP2040-Zero / Pro Micro USB-C", "category": "MCU", "qty": 1, "spec": "23.5 × 18 × 4 mm"},
            {"name": "Cherry MX / Gateron Mechanical Switches", "category": "Switch", "qty": 4, "spec": "14 × 14 mm cutout grid"},
            {"name": "EC11 Rotary Encoder + Keycaps", "category": "Input", "qty": 1, "spec": "Volume / timeline scrub"},
            {"name": "0.96\" OLED SSD1306", "category": "Display", "qty": 1, "spec": "Shows active shortcut layer"},
        ],
        "wiring_notes": "Switches -> GPIO 2, 3, 4, 5 to GND (INPUT_PULLUP). Encoder -> GPIO 6/7/8. OLED I2C -> GPIO 0/1.",
        "build_steps": [
            {"step": 1, "title": "Snap 4 Switches into Top Plate", "detail": "Press switches squarely into the 14×14 mm cutouts until clips latch under the 1.6 mm plate lip."},
            {"step": 2, "title": "Direct-Wire Matrix to RP2040", "detail": "Daisy-chain common GND leg across switches and run signal pins to GPIO2–5."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # MacroDeck 4+1 - Switch Plate + Base Tray
            tray = cad_kit.rounded_shell(outer=(96.0, 74.0, 26.0), wall=2.6, radius=6.0)
            tray = cad_kit.usb_c_cutout(tray, face=">Y", x=0.0, z=-4.0)

            plate = cq.Workplane("XY").box(92.0, 70.0, 2.2)
            # 4 Cherry MX 14x14mm cutouts + EC11 hole
            for sx in (-27.0, -9.0, 9.0, 27.0):
                plate = plate.faces(">Z").workplane().center(sx, -12.0).rect(14.0, 14.0).cutThruAll()
            plate = plate.faces(">Z").workplane().center(26.0, 14.0).hole(7.5)
            plate = plate.faces(">Z").workplane().center(-14.0, 14.0).rect(24.0, 13.0).cutThruAll()
            plate = plate.translate((0, 0, 13.5))

            parts = {"bottom_tray": tray, "switch_plate": plate}
        """),
        "firmware_language": "python",
        "firmware_code": textwrap.dedent("""\
            # MacroDeck 4+1 - CircuitPython USB HID Shortcut Controller
            import time, board, digitalio, usb_hid
            from adafruit_hid.keyboard import Keyboard
            from adafruit_hid.keycode import Keycode

            kbd = Keyboard(usb_hid.devices)
            pins = [board.GP2, board.GP3, board.GP4, board.GP5]
            buttons = []
            for p in pins:
                b = digitalio.DigitalInOut(p)
                b.switch_to_input(pull=digitalio.Pull.UP)
                buttons.append(b)

            macros = [
                (Keycode.COMMAND, Keycode.C),
                (Keycode.COMMAND, Keycode.V),
                (Keycode.COMMAND, Keycode.Z),
                (Keycode.COMMAND, Keycode.SHIFT, Keycode.Z),
            ]
            while True:
                for idx, btn in enumerate(buttons):
                    if not btn.value:
                        kbd.send(*macros[idx])
                        time.sleep(0.22)
                time.sleep(0.01)
        """),
    },
    {
        "slug": "airsense-co2-desk-monitor",
        "title": "AirSense Mini — Louvered CO₂ & Climate Monitor",
        "tagline": "Thermal-baffled vertical airflow enclosure separating the SCD41 CO₂ sensor from ESP32 heat.",
        "description": (
            "Accurate indoor CO₂ and temperature monitoring needs passive airflow without MCU self-heating. "
            "Features louvered top/bottom chimney vents, front OLED badge cutout, and rear USB-C input."
        ),
        "category": "cad_project",
        "price_usd": 22.00,
        "difficulty": "Intermediate",
        "estimated_build_time": "50 mins",
        "print_time": "3h 05m",
        "filament_grams": 68,
        "is_published": True,
        "is_featured": False,
        "tags": ["SCD41", "CO2", "Air Quality", "ESP32", "Vents"],
        "components": [
            {"name": "ESP32 DevKit V1", "category": "MCU", "qty": 1, "spec": "Upper compartment"},
            {"name": "Sensirion SCD41 / BME280 Sensor", "category": "Sensor", "qty": 1, "spec": "Lower cool airflow bay", "pinout": "I2C SDA/SCL parallel with OLED"},
            {"name": "0.96\" OLED SSD1306", "category": "Display", "qty": 1, "spec": "Live CO2 PPM & Temp"},
        ],
        "wiring_notes": "Shared I2C bus (GPIO21 SDA, GPIO22 SCL, 3.3V): OLED (0x3C) + SCD41 (0x62).",
        "build_steps": [
            {"step": 1, "title": "Print Main Body & Louvered Lid", "detail": "Ensure bottom and rear vent slots print clear for natural thermal convection."},
            {"step": 2, "title": "Mount Sensor in Lower Chamber", "detail": "Place SCD41 near the bottom intake louver so MCU heat rises above it."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # AirSense Mini - Ventilated CO2 Desk Monitor
            shell = cad_kit.rounded_shell(outer=(72.0, 44.0, 96.0), wall=2.4, radius=8.0)
            shell = cad_kit.display_pocket(
                shell, display_size=(27.3, 27.8, 4.0), active_area=(23.5, 13.5),
                ledge=1.5, offset_x=0.0, offset_z=22.0, face=">Y"
            )
            shell = cad_kit.vent_slots(shell, face="<X", count=5, slot_w=18.0, slot_h=2.4, pitch=5.5, z=-18.0)
            shell = cad_kit.vent_slots(shell, face=">X", count=5, slot_w=18.0, slot_h=2.4, pitch=5.5, z=-18.0)
            shell = cad_kit.usb_c_cutout(shell, face="<Y", x=0.0, z=-34.0)

            front_shell, louver_lid = cad_kit.split_shell(shell, axis="y", lip_clearance=0.2)
            parts = {"front_shell": front_shell, "louver_lid": louver_lid}
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // AirSense Mini - CO2 PPM Display Loop
            #include <Wire.h>
            #include <SensirionI2CScd4x.h>
            #include <Adafruit_SSD1306.h>

            SensirionI2CScd4x scd4x;
            Adafruit_SSD1306 display(128, 64, &Wire, -1);

            void setup() {
              Wire.begin(21, 22);
              display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
              scd4x.begin(Wire);
              scd4x.startPeriodicMeasurement();
            }

            void loop() {
              uint16_t co2 = 0; float t = 0, h = 0;
              if (scd4x.readMeasurement(co2, t, h) == 0 && co2 > 0) {
                display.clearDisplay();
                display.setTextSize(1); display.setCursor(0, 0);
                display.printf("AIR QUALITY  %.1fC %.0f%%", t, h);
                display.setTextSize(3); display.setCursor(8, 24);
                display.printf("%u", co2);
                display.setTextSize(1); display.print(" ppm");
                display.display();
              }
              delay(5000);
            }
        """),
    },
    {
        "slug": "studio-desk-clamp-mount",
        "title": "Studio Clamp Pro — Heavy-Duty Desk C-Clamp & Thumbscrew",
        "tagline": "Pure mechanical 3D-printable structural desk clamp & knurled M6 knob for cameras, mics & lights.",
        "description": (
            "Zero electronics required — ready-to-sell functional 3D model kit featuring a ribbed C-clamp frame "
            "(fits desks 12–48 mm thick) and matching ergonomic M6 star thumbscrew knob for tool-free tightening."
        ),
        "category": "3d_model",
        "price_usd": 12.00,
        "difficulty": "Beginner",
        "estimated_build_time": "15 mins",
        "print_time": "2h 40m",
        "filament_grams": 82,
        "is_published": True,
        "is_featured": False,
        "tags": ["Mechanical", "Clamp", "Desk Mount", "M6", "PETG"],
        "components": [
            {"name": "M6 × 45 mm Hex Bolt + Nut", "category": "Fastener", "qty": 1, "spec": "Captive hex pocket in knob"},
            {"name": "M6 Mounting Top Bore", "category": "Interface", "qty": 1, "spec": "Accepts standard ball-head or arm post"},
            {"name": "EVA Foam Desk Pad", "category": "Accessory", "qty": 2, "spec": "30 × 30 mm anti-slip grip pads"},
        ],
        "wiring_notes": "Purely mechanical assembly: print clamp flat on its side in PETG/PLA+ with 5 walls & 35% gyroid infill.",
        "build_steps": [
            {"step": 1, "title": "Print Clamp Frame on Side", "detail": "Side orientation places layer lines perpendicular to clamping load for maximum strength."},
            {"step": 2, "title": "Press M6 Hex Bolt into Knob", "detail": "Seat M6 bolt head cleanly inside the printed star thumbscrew and thread through the lower nut pocket."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq

            # Studio Clamp Pro - Structural C-Clamp + M6 Thumbscrew
            outer_c = cq.Workplane("XY").box(64.0, 32.0, 74.0)
            jaw_cut = cq.Workplane("XY").box(48.0, 36.0, 48.0).translate((10.0, 0.0, 0.0))
            clamp = outer_c.cut(jaw_cut).edges("|Y").fillet(3.0)
            clamp = clamp.faces(">Z").workplane().center(12.0, 0.0).hole(6.4, depth=14.0)
            clamp = clamp.faces("<Z").workplane().center(12.0, 0.0).hole(6.4, depth=14.0)

            knob = (
                cq.Workplane("XY")
                .circle(16.0).extrude(11.0)
                .faces(">Z").workplane().hole(6.2)
                .translate((12.0, 0.0, -50.0))
            )
            parts = {"clamp_body": clamp, "thumbscrew": knob}
        """),
        "firmware_language": "json",
        "firmware_code": textwrap.dedent("""\
            {
              "recommended_material": "PETG or PLA-CF",
              "layer_height_mm": 0.20,
              "wall_loops": 5,
              "infill_pattern": "gyroid",
              "infill_percent": 35,
              "supports": "none_when_printed_on_side"
            }
        """),
    },
    {
        "slug": "pirack-nano-pi4b-cage",
        "title": "PiRack Nano — Raspberry Pi 4B Open Cooling Cage",
        "tagline": "Precision M2.5 standoff frame + 4010 fan shroud for Raspberry Pi 4B with full port & GPIO access.",
        "description": (
            "An open-frame structural cage engineered around exact Raspberry Pi 4B mounting holes (58 × 49 mm pitch) "
            "plus a top 4010 cooling fan mount and Python PWM thermal fan-control script."
        ),
        "category": "enclosure",
        "price_usd": 15.00,
        "difficulty": "Beginner",
        "estimated_build_time": "25 mins",
        "print_time": "1h 55m",
        "filament_grams": 42,
        "is_published": True,
        "is_featured": False,
        "tags": ["Raspberry Pi 4", "Cooling", "4010 Fan", "PWM", "Open Frame"],
        "components": [
            {"name": "Raspberry Pi 4 Model B", "category": "SBC", "qty": 1, "spec": "85 × 56 × 17 mm PCB"},
            {"name": "4010 5V PWM Cooling Fan", "category": "Cooling", "qty": 1, "spec": "40 × 40 × 10 mm (32 mm hole pitch)", "pinout": "PWM→GPIO14"},
            {"name": "M2.5 Brass Standoffs & Screws", "category": "Fastener", "qty": 4, "spec": "58 × 49 mm board grid"},
        ],
        "wiring_notes": "Fan +5V -> Pin 4 | GND -> Pin 6 | PWM/Tach (optional NPN gate) -> GPIO 14 (Pin 8).",
        "build_steps": [
            {"step": 1, "title": "Mount Pi 4B to Base Frame", "detail": "Secure the Pi 4B onto the 4 raised M2.5 corner bosses."},
            {"step": 2, "title": "Attach Top 4010 Fan Shroud", "detail": "Screw the 4010 fan blowing downward over the CPU heatsink."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq

            # PiRack Nano - Precision Pi 4B Standoff Frame + Top Fan Shroud
            base = (
                cq.Workplane("XY")
                .rect(94.0, 66.0).extrude(3.0)
                .faces(">Z").workplane().rect(62.0, 38.0).cutThruAll()
            )
            # 4 corner M2.5 standoff bosses (58x49mm Pi 4 pitch)
            for bx in (-29.0, 29.0):
                for by in (-24.5, 24.5):
                    boss = cq.Workplane("XY").circle(3.4).extrude(7.5).translate((bx, by, 3.0))
                    base = base.union(boss)
                    hole = cq.Workplane("XY").circle(1.3).extrude(12.0).translate((bx, by, 0.0))
                    base = base.cut(hole)

            shroud = (
                cq.Workplane("XY")
                .rect(94.0, 66.0).extrude(3.0)
                .faces(">Z").workplane().hole(38.0)
                .translate((0, 0, 28.0))
            )
            parts = {"base": base, "fan_shroud": shroud}
        """),
        "firmware_language": "python",
        "firmware_code": textwrap.dedent("""\
            # PiRack Nano - Raspberry Pi 4B Thermal PWM Fan Controller
            import time, subprocess
            try:
                import RPi.GPIO as GPIO
            except ImportError:
                GPIO = None

            FAN_PIN = 14
            if GPIO:
                GPIO.setmode(GPIO.BCM)
                GPIO.setup(FAN_PIN, GPIO.OUT)
                pwm = GPIO.PWM(FAN_PIN, 250)
                pwm.start(40)

            def cpu_temp_c() -> float:
                raw = open("/sys/class/thermal/thermal_zone0/temp").read().strip()
                return int(raw) / 1000.0

            while True:
                t = cpu_temp_c()
                duty = 100 if t >= 68 else (65 if t >= 56 else (35 if t >= 46 else 0))
                if GPIO:
                    pwm.ChangeDutyCycle(duty)
                time.sleep(5)
        """),
    },
    {
        "slug": "cat-eyes-ai-keychain",
        "title": "NekoEyes Mini — Cat-Eared Display Keychain",
        "tagline": "Pocket-sized ESP32-C3 keychain with animated cat eyes on a 1.47\" IPS screen, USB-C charging & keyring loop.",
        "description": (
            "A compact 48 × 36 × 22 mm snap-together cat-eared keychain enclosure built around an ESP32-C3 SuperMini "
            "and 1.47-inch 172×320 IPS TFT display. Features a top-center reinforced keyring lug, angled cat ears with "
            "recessed inner accents, bottom USB-C port slot, and internal pocket for a 200 mAh LiPo cell."
        ),
        "category": "keychain",
        "price_usd": 4.99,
        "difficulty": "Beginner",
        "estimated_build_time": "30 mins",
        "print_time": "55m",
        "filament_grams": 18,
        "is_published": True,
        "is_featured": True,
        "tags": ["Keychain", "ESP32-C3", "ST7789", "Cat", "Portable", "USB-C"],
        "components": [
            {
                "name": "ESP32-C3 SuperMini",
                "category": "MCU",
                "qty": 1,
                "spec": "22.5 × 18.0 × 4.5 mm (USB-C)",
                "pinout": "GPIO4(CS), GPIO5(DC), GPIO6(MOSI), GPIO7(SCK), GPIO3(RST), GPIO10(BL)",
            },
            {
                "name": "1.47\" IPS TFT Display (172×320 ST7789)",
                "category": "Display",
                "qty": 1,
                "spec": "37.0 × 21.5 × 3.8 mm PCB (SPI)",
                "pinout": "VCC→3V3, GND→GND, SCL→GPIO7, SDA→GPIO6, RES→GPIO3, DC→GPIO5, CS→GPIO4",
            },
            {
                "name": "402030 200mAh 3.7V LiPo Battery",
                "category": "Power",
                "qty": 1,
                "spec": "30 × 20 × 4 mm",
                "pinout": "To TP4056 B+/B-",
            },
            {
                "name": "TP4056 USB-C LiPo Charger",
                "category": "Power",
                "qty": 1,
                "spec": "26 × 17 × 4 mm",
                "pinout": "OUT+ → Slide Switch → ESP32 5V",
            },
            {
                "name": "20mm Split Keyring + Chain",
                "category": "Hardware",
                "qty": 1,
                "spec": "Fits 3.5 mm top lug hole",
            },
        ],
        "wiring_notes": (
            "ST7789 1.47\" TFT -> ESP32-C3 SuperMini:\n"
            "VCC -> 3V3 | GND -> GND | SCL -> GPIO7 | SDA -> GPIO6\n"
            "RES -> GPIO3 | DC -> GPIO5 | CS -> GPIO4 | BLK -> GPIO10\n"
            "Power: 402030 LiPo -> TP4056 B+/B- -> Slide Switch -> ESP32-C3 5V/GND."
        ),
        "build_steps": [
            {"step": 1, "title": "Print Front & Back Keychain Shells", "detail": "Print in bright orange PLA/PETG at 0.16 mm layer height, 25% infill, 3 walls for a durable keyring loop."},
            {"step": 2, "title": "Seat 1.47\" Display & Solder ESP32-C3", "detail": "Drop the ST7789 panel into the front recess and solder short 30AWG wires directly to the ESP32-C3 pads."},
            {"step": 3, "title": "Install Battery & Snap Closed", "detail": "Tuck the 200 mAh LiPo behind the display, align the USB-C port with the bottom cutout, and snap the back cover shut."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # NekoEyes Mini - Cat-Eared Display Keychain Enclosure
            W, D, H = 48.0, 22.0, 36.0
            WALL = 2.0

            shell = cad_kit.rounded_shell(outer=(W, D, H), wall=WALL, radius=6.0)
            shell = cad_kit.window(shell, face="front", w=33.0, h=18.0, radius=3.5, x=0.0, z=-1.0)
            shell = cad_kit.usb_c_cutout(shell, face="bottom", x=0.0, z=0.0)

            # Cat ears on top-left and top-right
            ear_l = (
                cq.Workplane("XZ")
                .moveTo(-18.0, H / 2.0 - 2.0)
                .lineTo(-13.5, H / 2.0 + 9.5)
                .lineTo(-9.0, H / 2.0 - 2.0)
                .close()
                .extrude(6.0, both=True)
            )
            ear_r = (
                cq.Workplane("XZ")
                .moveTo(9.0, H / 2.0 - 2.0)
                .lineTo(13.5, H / 2.0 + 9.5)
                .lineTo(18.0, H / 2.0 - 2.0)
                .close()
                .extrude(6.0, both=True)
            )

            # Top center keyring loop
            ring_outer = cq.Workplane("XZ").circle(4.8).extrude(3.0, both=True).translate((0.0, 0.0, H / 2.0 + 2.5))
            ring_hole = cq.Workplane("XZ").circle(2.1).extrude(5.0, both=True).translate((0.0, 0.0, H / 2.0 + 2.5))
            keyring_lug = ring_outer.cut(ring_hole)

            shell = shell.union(ear_l).union(ear_r).union(keyring_lug)
            front_shell, back_cover = cad_kit.split_shell(shell, axis="y", lip_clearance=0.2)

            parts = {
                "front_shell": front_shell,
                "back_cover": back_cover,
            }
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // NekoEyes Mini - ESP32-C3 + ST7789 Animated Cat Eyes Keychain
            #include <Adafruit_GFX.h>
            #include <Adafruit_ST7789.h>
            #include <SPI.h>

            #define TFT_CS   4
            #define TFT_DC   5
            #define TFT_RST  3

            Adafruit_ST7789 tft = Adafruit_ST7789(TFT_CS, TFT_DC, TFT_RST);

            void drawCatEyes(int pupilDx, int blinkH) {
              tft.fillScreen(ST77XX_BLACK);
              int y = 86;
              if (blinkH <= 6) {
                tft.fillRoundRect(55, y, 75, 6, 3, ST77XX_YELLOW);
                tft.fillRoundRect(190, y, 75, 6, 3, ST77XX_YELLOW);
                return;
              }
              tft.fillRoundRect(55, y - blinkH / 2, 75, blinkH, 18, ST77XX_YELLOW);
              tft.fillRoundRect(190, y - blinkH / 2, 75, blinkH, 18, ST77XX_YELLOW);
              tft.fillEllipse(92 + pupilDx, y, 10, max(4, blinkH / 3), ST77XX_BLACK);
              tft.fillEllipse(227 + pupilDx, y, 10, max(4, blinkH / 3), ST77XX_BLACK);
            }

            void setup() {
              SPI.begin(7, -1, 6, TFT_CS);
              tft.init(172, 320);
              tft.setRotation(1);
              drawCatEyes(0, 56);
            }

            void loop() {
              drawCatEyes(-8, 56); delay(1400);
              drawCatEyes(8, 56);  delay(1400);
              drawCatEyes(0, 4);   delay(120);
              drawCatEyes(0, 56);  delay(2200);
            }
        """),
    },
    {
        "slug": "cyberdash-yeti-ai-deskbot",
        "title": "CyberDash Yeti — Horned AI Deskbot",
        "tagline": "Chunky horned yeti deskbot with dark bezel display, stubby arms, standing feet & ESP32 AI dashboard.",
        "description": (
            "A characterful 72 × 54 × 76 mm horned monster deskbot designed for crisp desk presence. Features "
            "twin curved horns, a 3-tuft crown, stubby arms, sturdy standing feet, a contrasting dark-gray display "
            "bezel for a 1.3\" OLED or 1.47\" TFT, and a rear snap-fit cover with USB-C power slot."
        ),
        "category": "deskbot",
        "price_usd": 9.00,
        "difficulty": "Beginner",
        "estimated_build_time": "45 mins",
        "print_time": "3h 15m",
        "filament_grams": 68,
        "is_published": True,
        "is_featured": True,
        "tags": ["Deskbot", "Yeti", "CyberDash", "ESP32", "OLED", "AI"],
        "components": [
            {
                "name": "ESP32-C3 SuperMini",
                "category": "MCU",
                "qty": 1,
                "spec": "22.5 × 18 × 4.5 mm (USB-C)",
                "pinout": "GPIO6(SDA), GPIO7(SCL), 3V3, GND",
            },
            {
                "name": "1.3\" OLED SH1106 / 1.47\" TFT",
                "category": "Display",
                "qty": 1,
                "spec": "35.4 × 33.5 × 4.0 mm PCB",
                "pinout": "VCC→3V3, GND→GND, SDA→GPIO6, SCL→GPIO7",
            },
            {
                "name": "TP4056 USB-C LiPo Charger",
                "category": "Power",
                "qty": 1,
                "spec": "26 × 17 × 4 mm",
            },
            {
                "name": "602530 1000mAh 3.7V LiPo",
                "category": "Power",
                "qty": 1,
                "spec": "30 × 25 × 6 mm",
            },
        ],
        "wiring_notes": (
            "Display I2C: SDA -> GPIO 6 | SCL -> GPIO 7 | VCC -> 3.3V | GND -> GND.\n"
            "USB-C power feeds directly through the rear bottom slot into ESP32-C3 or TP4056."
        ),
        "build_steps": [
            {"step": 1, "title": "Print Yeti Body & Contrast Bezel", "detail": "Print main body in matte white PLA (fuzzy skin optional for fur texture) and the display bezel in charcoal gray."},
            {"step": 2, "title": "Press-Fit Display into Bezel", "detail": "Seat the OLED/TFT into the gray bezel frame and snap it into the front cavity."},
            {"step": 3, "title": "Wire ESP32-C3 & Close Back Cover", "detail": "Connect I2C/SPI wires, flash the CyberDash firmware, and snap the rear cover shut."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # CyberDash Yeti - Horned Monster AI Deskbot
            W, D, H = 72.0, 52.0, 74.0
            WALL = 2.4

            body = cad_kit.rounded_shell(outer=(W, D, H), wall=WALL, radius=16.0)
            body = cad_kit.window(body, face="front", w=38.0, h=22.0, radius=5.0, x=0.0, z=4.0)
            body = cad_kit.usb_c_cutout(body, face="back", x=0.0, z=-24.0)

            # Horns & crown tufts
            body = cad_kit.cone_appendage(
                body, base_r=6.5, tip_r=1.8, height=14.0,
                position=(22.0, 0.0, H / 2.0 - 4.0), rotation=(0.0, 18.0, 0.0), mirror=True,
            )
            body = cad_kit.capsule_appendage(
                body, radius=3.5, length=8.0,
                position=(0.0, 0.0, H / 2.0 - 1.0), rotation=(0.0, 0.0, 0.0), mirror=False,
            )

            # Stubby arms & standing feet
            body = cad_kit.capsule_appendage(
                body, radius=7.5, length=16.0,
                position=(W / 2.0 - 1.0, 2.0, -6.0), rotation=(0.0, 28.0, 0.0), mirror=True,
            )
            body = cad_kit.capsule_appendage(
                body, radius=9.0, length=10.0,
                position=(17.0, 2.0, -H / 2.0 + 2.0), rotation=(0.0, 0.0, 0.0), mirror=True,
            )

            # Contrasting front display bezel frame
            bezel_outer = cq.Workplane("XZ").rect(46.0, 30.0).extrude(3.2).translate((0.0, D / 2.0 + 1.0, 4.0))
            bezel_inner = cq.Workplane("XZ").rect(36.0, 20.0).extrude(6.0).translate((0.0, D / 2.0 + 2.0, 4.0))
            bezel = bezel_outer.cut(bezel_inner)

            front_shell, back_cover = cad_kit.split_shell(body, axis="y", lip_clearance=0.2)

            parts = {
                "front_shell": front_shell,
                "bezel": bezel,
                "back_cover": back_cover,
            }
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // CyberDash Yeti - ESP32-C3 OLED Status & AI Deskbot
            #include <Wire.h>
            #include <Adafruit_GFX.h>
            #include <Adafruit_SSD1306.h>

            Adafruit_SSD1306 display(128, 64, &Wire, -1);

            void setup() {
              Wire.begin(6, 7);
              display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
              display.clearDisplay();
              display.setTextColor(SSD1306_WHITE);
              display.setTextSize(2);
              display.setCursor(10, 22);
              display.println("CYBERDASH");
              display.display();
            }

            void loop() {
              delay(1000);
            }
        """),
    },
    {
        "slug": "bunnybot-round-tft-ai-deskbot",
        "title": "BunnyBot — 1.28\" Round TFT AI Deskbot",
        "tagline": "Round bunny-eared AI companion for GC9A01 1.28\" TFT, ESP32-C3 SuperMini, TP4056 & 1000mAh LiPo.",
        "description": (
            "Exact parametric enclosure designed around the GC9A01 1.28-inch round TFT display, ESP32-C3 SuperMini, "
            "TP4056 USB-C LiPo charger, 602530 1000mAh battery, slide power switch, and 6×6mm tactile wake button. "
            "Includes front bunny-ear shell with circular bezel, rear snap cover, and animated eye firmware."
        ),
        "category": "deskbot",
        "price_usd": 9.00,
        "difficulty": "Beginner",
        "estimated_build_time": "40 mins",
        "print_time": "2h 15m",
        "filament_grams": 46,
        "is_published": True,
        "is_featured": True,
        "tags": ["Bunny", "GC9A01", "ESP32-C3", "Round TFT", "Deskbot", "AI"],
        "components": [
            {
                "name": "ESP32-C3 SuperMini",
                "category": "MCU",
                "qty": 1,
                "spec": "22.5 × 18 × 4.5 mm (USB-C)",
                "pinout": "GPIO4(CS), GPIO5(DC), GPIO6(SDA), GPIO7(SCL), GPIO3(RST)",
            },
            {
                "name": "GC9A01 1.28\" Round TFT (240×240)",
                "category": "Display",
                "qty": 1,
                "spec": "44 × 36 × 4 mm PCB (32.4 mm active circle)",
                "pinout": "VCC→3V3, GND→GND, SCL→GPIO7, SDA→GPIO6, RST→GPIO3, DC→GPIO5, CS→GPIO4",
            },
            {
                "name": "TP4056 USB-C LiPo Charger",
                "category": "Power",
                "qty": 1,
                "spec": "26 × 17 × 4 mm (1A)",
                "pinout": "B+/B- → LiPo, OUT+/OUT- → Switch",
            },
            {
                "name": "602530 1000mAh 3.7V LiPo",
                "category": "Power",
                "qty": 1,
                "spec": "30 × 25 × 6 mm (JST 2-pin)",
            },
            {
                "name": "Slide Power Switch (SPDT)",
                "category": "Input",
                "qty": 1,
                "spec": "8.5 × 3.5 × 3.5 mm",
            },
            {
                "name": "6×6mm Tactile Push Button",
                "category": "Input",
                "qty": 1,
                "spec": "6 × 6 × 7 mm",
                "pinout": "GPIO9 → GND",
            },
        ],
        "wiring_notes": (
            "GC9A01 1.28\" Round TFT -> ESP32-C3 SuperMini:\n"
            "VCC -> 3.3V | GND -> GND | SCL -> GPIO7 | SDA -> GPIO6\n"
            "RST -> GPIO3 | DC -> GPIO5 | CS -> GPIO4\n"
            "Power: 602530 LiPo -> TP4056 B+/B- -> Slide Switch -> ESP32-C3 5V.\n"
            "Wake/Mode Button: 6x6mm tactile switch between GPIO9 and GND."
        ),
        "build_steps": [
            {"step": 1, "title": "Print Bunny Shell & Back Cover", "detail": "Print in matte white PLA at 0.16 mm layer height, 20% gyroid infill, 3 wall loops."},
            {"step": 2, "title": "Seat GC9A01 Round TFT", "detail": "Align the circular screen in the 32.4 mm front bezel opening and secure the blue PCB inside."},
            {"step": 3, "title": "Wire Power, Switch & ESP32-C3", "detail": "Solder LiPo to TP4056, route slide switch inline to 5V, and connect SPI pins to ESP32-C3."},
            {"step": 4, "title": "Flash Firmware & Snap Shut", "detail": "Upload bunnybot_gc9a01.ino, test wake button on GPIO9, and snap the rear cover into place."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # BunnyBot - 1.28" Round TFT AI Deskbot Enclosure
            DIAM = 58.0
            DEPTH = 26.0
            WALL = 2.4

            shell = cad_kit.cylindrical_shell(diameter=DIAM, depth=DEPTH, wall=WALL, chamfer=3.5)

            # Circular front window for GC9A01 1.28" Round TFT (32.4mm active diameter)
            front_cut = cq.Workplane("XZ").circle(16.4).extrude(14.0).translate((0.0, DEPTH / 2.0, 0.0))
            shell = shell.cut(front_cut)

            # Bottom USB-C charging cutout
            shell = cad_kit.usb_c_cutout(shell, face="bottom", x=0.0, z=0.0)

            # Tall bunny ears on top
            shell = cad_kit.rounded_ear_appendage(
                shell, base_r=6.8, tip_r=5.0, height=34.0,
                position=(14.0, 0.0, DIAM / 2.0 - 5.0), rotation=(0.0, -22.0, 0.0), mirror=True,
            )

            # Two small front nub feet at bottom
            shell = cad_kit.capsule_appendage(
                shell, radius=4.2, length=3.0,
                position=(15.0, 5.0, -DIAM / 2.0 + 2.0), rotation=(0.0, 0.0, 0.0), mirror=True,
            )

            front_shell, back_cover = cad_kit.split_shell(shell, axis="y", lip_clearance=0.2)

            parts = {
                "front_shell": front_shell,
                "back_cover": back_cover,
            }
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // BunnyBot - ESP32-C3 + GC9A01 1.28" Round TFT AI Companion
            #include <Adafruit_GFX.h>
            #include <Adafruit_GC9A01A.h>
            #include <SPI.h>

            #define TFT_CS   4
            #define TFT_DC   5
            #define TFT_RST  3
            #define BTN_PIN  9

            Adafruit_GC9A01A tft(TFT_CS, TFT_DC, TFT_RST);

            void drawBunnyFace(int dx, bool blink) {
              tft.fillScreen(GC9A01A_BLACK);
              if (blink) {
                tft.fillRoundRect(55, 116, 48, 8, 4, GC9A01A_CYAN);
                tft.fillRoundRect(137, 116, 48, 8, 4, GC9A01A_CYAN);
                return;
              }
              tft.fillCircle(79 + dx, 112, 22, GC9A01A_CYAN);
              tft.fillCircle(161 + dx, 112, 22, GC9A01A_CYAN);
              tft.fillCircle(79 + dx, 112, 9, GC9A01A_BLACK);
              tft.fillCircle(161 + dx, 112, 9, GC9A01A_BLACK);
            }

            void setup() {
              pinMode(BTN_PIN, INPUT_PULLUP);
              SPI.begin(7, -1, 6, TFT_CS);
              tft.begin();
              drawBunnyFace(0, false);
            }

            void loop() {
              drawBunnyFace(-5, false); delay(1500);
              drawBunnyFace(5, false);  delay(1500);
              drawBunnyFace(0, true);   delay(110);
              drawBunnyFace(0, false);  delay(2000);
            }
        """),
    },
    {
        "slug": "squintcube-round-tft-pocket",
        "title": "SquintCube — Minimalist Round-TFT AI Block",
        "tagline": "Clean 46mm rounded-square pocket block with GC9A01 1.28\" round screen, sleepy yellow eyes & USB-C.",
        "description": (
            "A crisp, minimalist 46 × 46 × 22 mm rounded-square pocket companion built around a flush GC9A01 1.28-inch "
            "round TFT display and ESP32-C3 SuperMini. Features a centered circular bezel, bottom USB-C slot, "
            "optional corner lanyard loop, and internal pocket for a 1000 mAh LiPo battery."
        ),
        "category": "keychain",
        "price_usd": 0.00,
        "difficulty": "Beginner",
        "estimated_build_time": "30 mins",
        "print_time": "1h 10m",
        "filament_grams": 24,
        "is_published": True,
        "is_featured": True,
        "tags": ["Square", "GC9A01", "ESP32-C3", "Keychain", "Minimalist", "Eyes"],
        "components": [
            {
                "name": "ESP32-C3 SuperMini",
                "category": "MCU",
                "qty": 1,
                "spec": "22.5 × 18 × 4.5 mm (USB-C)",
                "pinout": "GPIO4(CS), GPIO5(DC), GPIO6(SDA), GPIO7(SCL), GPIO3(RST)",
            },
            {
                "name": "GC9A01 1.28\" Round TFT (240×240)",
                "category": "Display",
                "qty": 1,
                "spec": "44 × 36 × 4 mm PCB (32.4 mm active circle)",
                "pinout": "VCC→3V3, GND→GND, SCL→GPIO7, SDA→GPIO6, RST→GPIO3, DC→GPIO5, CS→GPIO4",
            },
            {
                "name": "602530 1000mAh 3.7V LiPo",
                "category": "Power",
                "qty": 1,
                "spec": "30 × 25 × 6 mm (JST 2-pin)",
            },
            {
                "name": "TP4056 USB-C LiPo Charger",
                "category": "Power",
                "qty": 1,
                "spec": "26 × 17 × 4 mm",
            },
        ],
        "wiring_notes": (
            "GC9A01 -> ESP32-C3 SuperMini:\n"
            "VCC -> 3.3V | GND -> GND | SCL -> GPIO7 | SDA -> GPIO6 | RST -> GPIO3 | DC -> GPIO5 | CS -> GPIO4.\n"
            "Power: 602530 LiPo -> TP4056 B+/B- -> ESP32-C3 5V/GND."
        ),
        "build_steps": [
            {"step": 1, "title": "Print Front Block & Back Lid", "detail": "Print in matte cream/white PLA at 0.16 mm layer height, 20% infill, 3 wall loops."},
            {"step": 2, "title": "Seat GC9A01 Round TFT", "detail": "Align the 1.28\" round screen flush behind the 32.8 mm circular front opening."},
            {"step": 3, "title": "Flash Squint Eyes & Snap Shut", "detail": "Upload squintcube.ino to ESP32-C3, tuck the 1000 mAh LiPo inside, and snap the back lid closed."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # SquintCube - Minimalist Rounded-Square Round-TFT Pocket Block
            W, D, H = 46.0, 22.0, 46.0
            WALL = 2.2

            shell = cad_kit.rounded_shell(outer=(W, D, H), wall=WALL, radius=4.5)
            circle_cut = cq.Workplane("XZ").circle(16.4).extrude(14.0).translate((0.0, D / 2.0, 0.0))
            shell = shell.cut(circle_cut)
            shell = cad_kit.usb_c_cutout(shell, face="bottom", x=0.0, z=0.0)

            front_shell, back_cover = cad_kit.split_shell(shell, axis="y", lip_clearance=0.2)

            parts = {
                "front_shell": front_shell,
                "back_cover": back_cover,
            }
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // SquintCube - GC9A01 Sleepy Half-Moon Yellow Eyes
            #include <Adafruit_GFX.h>
            #include <Adafruit_GC9A01A.h>
            #include <SPI.h>

            Adafruit_GC9A01A tft(4, 5, 3);

            void drawSquintEyes(int dx) {
              tft.fillScreen(0x0842);
              tft.fillCircle(86 + dx, 120, 26, GC9A01A_YELLOW);
              tft.fillCircle(154 + dx, 120, 26, GC9A01A_YELLOW);
              tft.fillRect(54 + dx, 90, 134, 30, 0x0842);
            }

            void setup() {
              SPI.begin(7, -1, 6, 4);
              tft.begin();
              drawSquintEyes(0);
            }

            void loop() {
              drawSquintEyes(-6); delay(1800);
              drawSquintEyes(6);  delay(1800);
              drawSquintEyes(0);  delay(2200);
            }
        """),
    },
    {
        "slug": "retroboy-arcade-ai-deskbot",
        "title": "RetroBoy Mini — Arcade Handheld AI Deskbot",
        "tagline": "Vertical Gameboy-inspired ESP32 deskbot with 1.47\" IPS screen, tactile A/B buttons & speaker grill.",
        "description": (
            "A nostalgic 58 × 26 × 84 mm vertical arcade deskbot enclosure with a crisp rectangular TFT screen bezel, "
            "tactile A/B action buttons, D-pad recess, front speaker slots, and bottom USB-C port."
        ),
        "category": "deskbot",
        "price_usd": 0.00,
        "difficulty": "Beginner",
        "estimated_build_time": "45 mins",
        "print_time": "2h 20m",
        "filament_grams": 48,
        "is_published": True,
        "is_featured": True,
        "tags": ["Retro", "Arcade", "Deskbot", "ESP32-C3", "Buttons", "TFT"],
        "components": [
            {
                "name": "ESP32-C3 SuperMini",
                "category": "MCU",
                "qty": 1,
                "spec": "22.5 × 18 × 4.5 mm",
                "pinout": "SPI + GPIO8/9 Buttons",
            },
            {
                "name": "1.47\" IPS TFT Display (172×320 ST7789)",
                "category": "Display",
                "qty": 1,
                "spec": "37 × 21.5 × 3.8 mm PCB",
            },
            {
                "name": "6×6mm Tactile Push Button",
                "category": "Input",
                "qty": 2,
                "spec": "6 × 6 × 7 mm (A/B buttons)",
                "pinout": "GPIO8 / GPIO9 → GND",
            },
        ],
        "wiring_notes": "ST7789 SPI -> GPIO4(CS), GPIO5(DC), GPIO6(MOSI), GPIO7(SCK), GPIO3(RST). Buttons -> GPIO8 & GPIO9.",
        "build_steps": [
            {"step": 1, "title": "Print Handheld Front & Back", "detail": "Print face-up at 0.16 mm layer height in retro gray or atomic purple PLA."},
            {"step": 2, "title": "Mount Screen & Tactile Switches", "detail": "Seat the ST7789 display in the upper window and press-fit the two 6×6 mm A/B buttons."},
            {"step": 3, "title": "Flash Retro Face & Close", "detail": "Upload firmware, connect USB-C, and snap the back shell closed."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # RetroBoy Mini - Vertical Arcade AI Deskbot
            W, D, H = 58.0, 26.0, 84.0
            WALL = 2.2

            shell = cad_kit.rounded_shell(outer=(W, D, H), wall=WALL, radius=6.0)
            shell = cad_kit.window(shell, face="front", w=38.0, h=26.0, radius=3.0, x=0.0, z=18.0)
            shell = cad_kit.usb_c_cutout(shell, face="bottom", x=0.0, z=0.0)

            # A / B tactile button holes
            btn_a = cq.Workplane("XZ").circle(3.4).extrude(14.0).translate((14.0, D / 2.0, -14.0))
            btn_b = cq.Workplane("XZ").circle(3.4).extrude(14.0).translate((4.0, D / 2.0, -18.0))
            shell = shell.cut(btn_a).cut(btn_b)

            front_shell, back_cover = cad_kit.split_shell(shell, axis="y", lip_clearance=0.2)
            parts = {"front_shell": front_shell, "back_cover": back_cover}
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // RetroBoy Mini - Pixel Face + Button Mood Switcher
            #include <Adafruit_GFX.h>
            #include <Adafruit_ST7789.h>
            #include <SPI.h>

            Adafruit_ST7789 tft(4, 5, 3);
            int mood = 0;

            void setup() {
              pinMode(8, INPUT_PULLUP);
              pinMode(9, INPUT_PULLUP);
              SPI.begin(7, -1, 6, 4);
              tft.init(172, 320);
              tft.setRotation(1);
            }

            void loop() {
              if (!digitalRead(8)) { mood = (mood + 1) % 3; delay(220); }
              tft.fillScreen(ST77XX_BLACK);
              tft.fillRoundRect(70, 50, 50, 50, 10, mood == 1 ? ST77XX_CYAN : ST77XX_GREEN);
              tft.fillRoundRect(200, 50, 50, 50, 10, mood == 1 ? ST77XX_CYAN : ST77XX_GREEN);
              delay(400);
            }
        """),
    },
    {
        "slug": "shibabot-visor-keychain",
        "title": "ShibaBot — Cyber Visor OLED Keychain",
        "tagline": "Pointed-ear Shiba keychain with wide cyber-visor 0.91\" OLED slot and keyring loop.",
        "description": (
            "Sleek 48 × 20 × 38 mm cyber-Shiba keychain enclosure featuring pointed fox/Shiba ears, "
            "a wide pill-shaped visor window for a 0.91-inch 128×32 I2C OLED, top keyring lug, and USB-C cutout."
        ),
        "category": "keychain",
        "price_usd": 0.00,
        "difficulty": "Beginner",
        "estimated_build_time": "25 mins",
        "print_time": "45m",
        "filament_grams": 15,
        "is_published": True,
        "is_featured": False,
        "tags": ["Keychain", "Shiba", "OLED", "ESP32-C3", "Visor"],
        "components": [
            {"name": "ESP32-C3 SuperMini", "category": "MCU", "qty": 1, "spec": "22.5 × 18 × 4.5 mm", "pinout": "GPIO6(SDA), GPIO7(SCL)"},
            {"name": "0.91\" OLED 128×32 I2C", "category": "Display", "qty": 1, "spec": "38 × 12 × 3.5 mm PCB", "pinout": "SDA→GPIO6, SCL→GPIO7, VCC→3V3"},
            {"name": "20mm Split Keyring", "category": "Hardware", "qty": 1, "spec": "Fits 3.5 mm top lug"},
        ],
        "wiring_notes": "0.91\" OLED I2C: SDA -> GPIO6 | SCL -> GPIO7 | VCC -> 3.3V | GND -> GND.",
        "build_steps": [
            {"step": 1, "title": "Print Cyber Shiba Shells", "detail": "Print in golden-amber or cyber-blue PLA at 0.16 mm layer height."},
            {"step": 2, "title": "Install 0.91\" OLED & ESP32-C3", "detail": "Drop the 128×32 OLED behind the wide visor slot and snap closed."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # ShibaBot - Cyber Visor 0.91" OLED Keychain
            W, D, H = 48.0, 20.0, 36.0
            shell = cad_kit.rounded_shell(outer=(W, D, H), wall=2.0, radius=6.0)
            shell = cad_kit.window(shell, face="front", w=34.0, h=11.0, radius=4.5, x=0.0, z=1.0)
            shell = cad_kit.usb_c_cutout(shell, face="bottom", x=0.0, z=0.0)

            shell = cad_kit.cone_appendage(
                shell, base_r=5.5, tip_r=1.4, height=11.0,
                position=(14.0, 0.0, H / 2.0 - 2.0), rotation=(0.0, 10.0, 0.0), mirror=True,
            )
            ring_out = cq.Workplane("XZ").circle(4.5).extrude(3.0, both=True).translate((0.0, 0.0, H / 2.0 + 2.5))
            ring_in = cq.Workplane("XZ").circle(2.0).extrude(5.0, both=True).translate((0.0, 0.0, H / 2.0 + 2.5))
            shell = shell.union(ring_out.cut(ring_in))

            front_shell, back_cover = cad_kit.split_shell(shell, axis="y", lip_clearance=0.2)
            parts = {"front_shell": front_shell, "back_cover": back_cover}
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // ShibaBot - 128x32 Cyber Visor Scanner
            #include <Wire.h>
            #include <Adafruit_GFX.h>
            #include <Adafruit_SSD1306.h>

            Adafruit_SSD1306 display(128, 32, &Wire, -1);
            int x = 0, dir = 4;

            void setup() {
              Wire.begin(6, 7);
              display.begin(SSD1306_SWITCHCAPVCC, 0x3C);
            }

            void loop() {
              display.clearDisplay();
              display.fillRoundRect(x, 8, 28, 16, 6, SSD1306_WHITE);
              display.display();
              x += dir;
              if (x <= 0 || x >= 100) dir = -dir;
              delay(30);
            }
        """),
    },
    {
        "slug": "radarorb-ai-voice-pod",
        "title": "RadarOrb — Round TFT + NeoPixel AI Pod",
        "tagline": "Pedestal desktop AI orb with GC9A01 1.28\" round screen, WS2812B LED halo & voice-reactive visuals.",
        "description": (
            "A sleek 64 mm circular AI pod mounted on a weighted desktop pedestal ring. Designed for the GC9A01 1.28\" "
            "round TFT, WS2812B 16-LED ring halo, ESP32-C3 SuperMini, and rear USB-C power input."
        ),
        "category": "deskbot",
        "price_usd": 0.00,
        "difficulty": "Intermediate",
        "estimated_build_time": "50 mins",
        "print_time": "2h 40m",
        "filament_grams": 54,
        "is_published": True,
        "is_featured": False,
        "tags": ["Orb", "GC9A01", "WS2812B", "ESP32-C3", "AI", "Deskbot"],
        "components": [
            {"name": "ESP32-C3 SuperMini", "category": "MCU", "qty": 1, "spec": "22.5 × 18 × 4.5 mm"},
            {"name": "GC9A01 1.28\" Round TFT (240×240)", "category": "Display", "qty": 1, "spec": "44 × 36 × 4 mm PCB"},
            {"name": "WS2812B 16-LED Ring", "category": "LED", "qty": 1, "spec": "45 mm OD", "pinout": "DIN→GPIO10"},
        ],
        "wiring_notes": "GC9A01 SPI -> GPIO4(CS), GPIO5(DC), GPIO6(SDA), GPIO7(SCL), GPIO3(RST). WS2812B DIN -> GPIO10.",
        "build_steps": [
            {"step": 1, "title": "Print Orb Shells & Pedestal Stand", "detail": "Print orb in matte black/navy PLA and pedestal ring in silk silver or cyan."},
            {"step": 2, "title": "Seat LED Halo & Round TFT", "detail": "Mount the 16-LED ring behind the front bezel and center the GC9A01 display."},
        ],
        "cad_language": "python",
        "cad_code": textwrap.dedent("""\
            import cadquery as cq
            import cad_kit

            # RadarOrb - Desktop AI Pod with Pedestal Base
            DIAM, DEPTH, WALL = 64.0, 30.0, 2.4
            orb = cad_kit.cylindrical_shell(diameter=DIAM, depth=DEPTH, wall=WALL, chamfer=4.0)
            orb = orb.cut(cq.Workplane("XZ").circle(16.4).extrude(16.0).translate((0.0, DEPTH / 2.0, 0.0)))
            orb = cad_kit.usb_c_cutout(orb, face="back", x=0.0, z=-14.0)

            stand = (
                cq.Workplane("XY")
                .circle(26.0)
                .extrude(6.0)
                .translate((0.0, 0.0, -DIAM / 2.0 - 2.0))
            )
            front_shell, back_cover = cad_kit.split_shell(orb, axis="y", lip_clearance=0.2)
            parts = {"front_shell": front_shell, "back_cover": back_cover, "stand": stand}
        """),
        "firmware_language": "cpp",
        "firmware_code": textwrap.dedent("""\
            // RadarOrb - Animated AI Core Ring on GC9A01
            #include <Adafruit_GFX.h>
            #include <Adafruit_GC9A01A.h>
            #include <SPI.h>

            Adafruit_GC9A01A tft(4, 5, 3);
            int r = 18, dr = 3;

            void setup() {
              SPI.begin(7, -1, 6, 4);
              tft.begin();
            }

            void loop() {
              tft.fillScreen(GC9A01A_BLACK);
              tft.drawCircle(120, 120, r, GC9A01A_CYAN);
              tft.fillCircle(120, 120, 16, GC9A01A_CYAN);
              r += dr;
              if (r >= 96 || r <= 18) dr = -dr;
              delay(45);
            }
        """),
    },
]


def _render_thumbnail(mesh: trimesh.Trimesh, output_png: str) -> None:
    """Renders a clean Blue Sky Glassmorphism studio isometric PNG preview of the CAD solid."""
    faces = mesh.faces
    if len(faces) > 2500:
        stride = max(1, len(faces) // 2500)
        faces = faces[::stride]
    verts_subset = mesh.vertices[faces]

    fig = plt.figure(figsize=(6.4, 4.0), facecolor="#071324")
    ax = fig.add_subplot(111, projection="3d")
    ax.set_facecolor("#071324")
    ax.axis("off")

    poly = Poly3DCollection(
        verts_subset,
        alpha=0.94,
        facecolor="#1E4B7A",
        edgecolor="#38BDF8",
        linewidths=0.35,
    )
    ax.add_collection3d(poly)
    scale = mesh.vertices.flatten()
    ax.auto_scale_xyz(scale, scale, scale)
    ax.view_init(elev=26, azim=42)

    plt.savefig(output_png, bbox_inches="tight", pad_inches=0.06, dpi=110, facecolor="#071324")
    plt.close(fig)


def compile_cad_project_assets(
    cad_code: str,
    target_dir: str,
) -> Dict[str, Any]:
    """
    Executes parametric CadQuery script defining `parts = {...}` inside an isolated namespace
    and exports `model.glb`, `model.stl`, `model.step`, and `thumbnail.png` into target_dir.
    """
    import cad_kit

    os.makedirs(target_dir, exist_ok=True)
    namespace: Dict[str, Any] = {"cq": cq, "cad_kit": cad_kit, "__builtins__": __builtins__}
    exec(cad_code, namespace, namespace)  # Controlled local seed/studio execution

    raw_parts = namespace.get("parts")
    if not isinstance(raw_parts, dict) or not raw_parts:
        raise ValueError("CAD code must populate a non-empty `parts = {'name': cq.Workplane}` dictionary.")

    scene_meshes: List[trimesh.Trimesh] = []
    compound_solids: List[Any] = []
    part_stls: List[str] = []

    for idx, (pname, pobj) in enumerate(raw_parts.items()):
        tmp_stl = os.path.join(target_dir, f"_part_{idx}.stl")
        cq.exporters.export(pobj, tmp_stl, cq.exporters.ExportTypes.STL, tolerance=0.03, angularTolerance=0.12)
        part_stls.append(tmp_stl)

        m = trimesh.load(tmp_stl, force="mesh")
        rgba = PART_COLORS.get(pname, [38 + (idx * 24) % 90, 120 + (idx * 35) % 110, 220, 255])
        m.visual.face_colors = rgba
        scene_meshes.append(m)

        try:
            compound_solids.append(pobj.val())
        except Exception:
            pass

    glb_path = os.path.join(target_dir, "model.glb")
    stl_path = os.path.join(target_dir, "model.stl")
    step_path = os.path.join(target_dir, "model.step")
    thumb_path = os.path.join(target_dir, "thumbnail.png")

    combined_mesh = trimesh.util.concatenate(scene_meshes) if len(scene_meshes) > 1 else scene_meshes[0]
    scene = trimesh.Scene({list(raw_parts.keys())[i]: scene_meshes[i] for i in range(len(scene_meshes))})
    scene.export(glb_path)

    # Export clean combined STL & STEP
    combined_mesh.export(stl_path)
    if compound_solids:
        try:
            comp = cq.Compound.makeCompound(compound_solids)
            cq.exporters.export(comp, step_path, cq.exporters.ExportTypes.STEP)
        except Exception:
            first_obj = next(iter(raw_parts.values()))
            cq.exporters.export(first_obj, step_path, cq.exporters.ExportTypes.STEP)

    _render_thumbnail(combined_mesh, thumb_path)

    for p in part_stls:
        if os.path.exists(p):
            os.remove(p)

    return {
        "glb_path": glb_path,
        "stl_path": stl_path,
        "step_path": step_path,
        "thumbnail_path": thumb_path,
        "file_size": os.path.getsize(glb_path),
        "vertex_count": int(len(combined_mesh.vertices)),
        "face_count": int(len(combined_mesh.faces)),
    }


def ensure_catalog_seeded(upsert_fn) -> int:
    """Compiles and persists starter catalog projects into storage via upsert_fn callback."""
    count = 0
    for item in SEED_PROJECTS:
        try:
            slug = item["slug"]
            out_dir = os.path.join(os.path.expanduser("~/.3dme/catalog"), slug)
            assets = compile_cad_project_assets(item["cad_code"], out_dir)
            payload = dict(item)
            payload.update(assets)
            upsert_fn(payload)
            count += 1
        except Exception as exc:
            logger.error(f"Failed seeding catalog project '{item.get('slug')}': {exc}", exc_info=True)
    return count
