"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Play } from "lucide-react";

const PEEPS = [
  "381d6479-f5b5-49ca-82f3-474c87c62996",
  "9df39fca-20db-4273-bf7e-488d04a13321",
  "3c8ee64a-67b3-4a2c-84d5-c665c725e7c5",
  "3ccafa92-f479-4885-a6fb-0af92993b7f6",
  "735686b6-9bd5-4ab1-9fe6-59c50b5e2eb0",
  "3f775475-8920-4f55-b7c1-16bf192a0b1f",
  "b56ceaf5-7fb3-40a2-bb1a-d41c547c71ca",
  "4bd0452d-b321-4488-b57a-0c52dc73ceb1",
  "5d3553c5-a46f-4238-bcb5-02ff60b0f907",
  "6669baf9-e6d8-476b-abd4-e3d52517aee8",
  "2a2fffcb-9e4e-4610-a2ec-c2c334e29001",
  "742a5c0b-c77f-4ab3-96eb-dbca387f5ff8",
  "da0b3073-d6fd-46d2-a1f6-747fbfedf2b1",
  "d9738cd5-9685-47c4-9eab-e004c4d83776",
  "706557e0-8408-4b07-bcab-2968cf4c493e",
].map((id) => `https://floo.design/api/a/${id}.svg`);

const THINGS_TO_MAKE = [
  "3D model",
  "print-ready part",
  "custom CAD design",
  "textured model",
];

type Person = {
  wrapper: HTMLDivElement;
  element: HTMLDivElement;
  image: HTMLImageElement;
  t: number;
  dir: number;
  speed: number;
  x: number;
  depth: number;
};

function ArrowIcon() {
  return (
    <ArrowRight
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
      aria-hidden="true"
    />
  );
}

export function HeroSection() {
  const crowdRef = useRef<HTMLDivElement>(null);
  const thingRef = useRef<HTMLSpanElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const reducedMotion = Boolean(prefersReducedMotion);

  useEffect(() => {
    const output = thingRef.current;
    if (!output) return;

    let thingIndex = 0;
    let characterIndex = THINGS_TO_MAKE[0].length;
    let deleting = false;
    let typingInterval = 0;
    output.textContent = THINGS_TO_MAKE[0];

    if (!reducedMotion) {
      typingInterval = window.setInterval(() => {
        const thing = THINGS_TO_MAKE[thingIndex];

        if (!deleting) {
          characterIndex += 1;
          if (characterIndex > thing.length) {
            deleting = true;
            characterIndex = thing.length + 8;
          }
        } else {
          characterIndex -= 1;
          if (characterIndex < 0) {
            deleting = false;
            thingIndex = (thingIndex + 1) % THINGS_TO_MAKE.length;
            characterIndex = 0;
          }
        }

        output.textContent = thing.slice(
          0,
          Math.max(0, Math.min(characterIndex, thing.length)),
        );
      }, 70);
    }

    return () => window.clearInterval(typingInterval);
  }, [reducedMotion]);

  useEffect(() => {
    const crowd = crowdRef.current;
    if (!crowd) return;

    const people: Person[] = [];
    let mouseX = 0;
    let targetMouseX = 0;
    let lastFrame = performance.now();
    let frame = 0;

    const place = (person: Person, anywhere = false) => {
      person.t = 31 + Math.random() * 54;
      const width = 146 + (person.t - 31.8) * 2.62;
      person.dir = Math.random() < 0.5 ? 1 : -1;
      person.speed = 108 / (9 + Math.random() * 27);
      person.x = anywhere
        ? -5 + Math.random() * 110
        : person.dir > 0
          ? -5
          : 104;
      person.depth = (person.t - 31) / 54;

      person.wrapper.style.cssText = `top:${person.t.toFixed(2)}%;width:${width.toFixed(1)}px;height:${(width * 1.35).toFixed(1)}px;z-index:${Math.floor(person.t)};`;
      person.image.src = PEEPS[Math.floor(Math.random() * PEEPS.length)];
      person.image.style.filter = `blur(${Math.max(0.04, (78 - person.t) * 0.05).toFixed(2)}px)`;
      person.image.style.transform = `scaleX(${person.dir})`;
    };

    for (let index = 0; index < 64; index += 1) {
      const wrapper = document.createElement("div");
      wrapper.className = "absolute left-0 will-change-transform";

      const element = document.createElement("div");
      element.className =
        "h-full w-full will-change-transform [backface-visibility:hidden]";

      const image = document.createElement("img");
      image.alt = "";
      image.draggable = false;
      image.decoding = "async";
      image.className = "block h-full w-full";

      element.appendChild(image);
      wrapper.appendChild(element);
      crowd.appendChild(wrapper);

      const person: Person = {
        wrapper,
        element,
        image,
        t: 0,
        dir: 1,
        speed: 0,
        x: 0,
        depth: 0,
      };
      place(person, true);
      people.push(person);
    }

    const handlePointerMove = (event: PointerEvent) => {
      targetMouseX = event.clientX / window.innerWidth - 0.5;
    };

    if (!reducedMotion) {
      window.addEventListener("pointermove", handlePointerMove);
    }

    const animate = (now: number) => {
      const delta = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      mouseX += (targetMouseX - mouseX) * 0.06;

      people.forEach((person) => {
        if (!reducedMotion) {
          person.x += person.dir * person.speed * delta;
          if (person.x > 104 || person.x < -6) place(person);
        }

        person.element.style.transform = `translate3d(calc(-50% + ${person.x.toFixed(2)}vw), -50%, 0)`;
        person.wrapper.style.transform = `translate3d(${(-mouseX * person.depth * 3).toFixed(2)}vw, 0, 0)`;
      });

      if (!reducedMotion) frame = requestAnimationFrame(animate);
    };

    if (!reducedMotion) {
      frame = requestAnimationFrame(animate);
    } else {
      people.forEach((person) => {
        person.element.style.transform = `translate3d(calc(-50% + ${person.x.toFixed(2)}vw), -50%, 0)`;
      });
    }

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", handlePointerMove);
      crowd.innerHTML = "";
    };
  }, [reducedMotion]);

  return (
    <section className="relative isolate min-h-[calc(100svh-5rem)] w-full overflow-hidden bg-[#DCEBF5] font-sans text-[#0B132B] antialiased dark:bg-[#0B132B] dark:text-[#F1F7FF]">
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[-260px] -ml-[450px] h-[760px] w-[900px] rounded-full bg-[conic-gradient(from_0deg,#7cc8f9,#536fff,#563cf5,#7cc8f9)] opacity-[0.2] blur-[150px] dark:opacity-[0.28]"
        animate={reducedMotion ? undefined : { rotate: 360 }}
        transition={{ duration: 72, ease: "linear", repeat: Infinity }}
      />

      <div className="relative z-[5] px-5 pb-24 pt-[72px] text-center md:pt-20">
        <motion.div
          initial={{ opacity: 0, y: reducedMotion ? 0 : 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <h1 className="text-[clamp(48px,6.4vw,82px)] font-bold leading-[0.98] tracking-[-3.6px] text-[#0B132B] dark:text-white">
            Bring your ideas to
            <br />
            <span className="relative inline-block">
              life in 3D.
              <svg
                viewBox="0 0 520 22"
                preserveAspectRatio="none"
                className="absolute -bottom-[14px] left-[-1%] h-[22px] w-[102%] overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="hero-underline-gradient" x1="0" x2="1">
                    <stop stopColor="#38bdf8" />
                    <stop offset=".55" stopColor="#2563eb" />
                    <stop offset="1" stopColor="#4f46e5" />
                  </linearGradient>
                </defs>
                <motion.path
                  pathLength="1"
                  d="M6 14C120 4 300 3 514 12"
                  fill="none"
                  stroke="url(#hero-underline-gradient)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1, delay: 0.35, ease: "easeOut" }}
                />
              </svg>
            </span>
          </h1>

          <p className="mx-auto mt-[30px] max-w-[720px] text-[17px] leading-[1.6] text-slate-600 sm:text-[19px] dark:text-slate-300">
            Turn an image or a text prompt into a textured 3D model, or build
            precise parametric CAD parts—all on your own device.
          </p>

          <motion.div
            className="mt-[30px] flex flex-col justify-center gap-3 sm:flex-row sm:gap-5"
            initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.55,
              delay: 0.16,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <Link
              href="/convert"
              className="group relative inline-flex h-14 items-center justify-center gap-2.5 overflow-hidden rounded-xl bg-gradient-to-b from-[#438cf4] to-[#3159e8] px-[34px] text-[17px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,.35),0_0_0_1px_rgba(49,89,232,.45),0_16px_40px_-12px_rgba(49,89,232,.5)] transition hover:brightness-105"
            >
              <motion.span
                aria-hidden="true"
                className="absolute inset-y-0 -left-[60%] w-[40%] skew-x-[-20deg] bg-gradient-to-r from-transparent via-white/50 to-transparent"
                animate={reducedMotion ? undefined : { x: [0, 380] }}
                transition={{
                  duration: 1.1,
                  delay: 0.7,
                  repeat: Infinity,
                  repeatDelay: 2.8,
                  ease: "easeInOut",
                }}
              />
              <span className="relative">Start creating</span>
              <span className="relative transition-transform group-hover:translate-x-[3px]">
                <ArrowIcon />
              </span>
            </Link>

            <Link
              href="/#how-it-works"
              className="inline-flex h-14 items-center justify-center gap-2.5 rounded-xl border border-blue-200/80 bg-white/65 px-[30px] text-[17px] font-bold text-[#0B132B] shadow-sm backdrop-blur-xl transition hover:bg-white/90 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:hover:bg-white/[0.08]"
            >
              <Play
                className="h-[18px] w-[18px] fill-current text-blue-600 dark:text-sky-300"
                aria-hidden="true"
              />
              See how it works
            </Link>
          </motion.div>

          <motion.div
            className="relative mx-auto mt-[34px] w-full max-w-[640px]"
            initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.55,
              delay: 0.26,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <div className="absolute -inset-x-[140px] -inset-y-[30px] -z-10 bg-[radial-gradient(closest-side,rgba(94,146,218,.28),transparent)] dark:bg-[radial-gradient(closest-side,rgba(49,89,232,.32),transparent)]" />

            <h2 className="font-[Caveat,cursive] text-[34px] font-bold leading-tight text-[#0B132B] dark:text-white">
              Start with an image, a prompt, or a part.
            </h2>

            <p className="mb-4 mt-2 text-[15px] text-slate-600 dark:text-slate-300">
              Create locally. Keep your designs on your device.
            </p>

            <div className="relative rounded-2xl border border-blue-100/90 bg-white/75 p-3 pl-[18px] text-left shadow-[0_24px_56px_-20px_rgba(35,73,132,.3)] backdrop-blur-xl dark:border-white/15 dark:bg-[#101a35]/85">
              <div className="pointer-events-none absolute -inset-px rounded-[17px] border border-blue-400/30 dark:border-blue-300/30" />

              <div className="flex items-center gap-2.5">
                <div className="min-w-0 flex-1 text-[16px] text-slate-500 dark:text-slate-300">
                  Create a{" "}
                  <b
                    ref={thingRef}
                    className="font-medium text-[#0B132B] dark:text-white"
                  >
                    3D model
                  </b>
                  {!reducedMotion && (
                    <motion.i
                      aria-hidden="true"
                      className="ml-0.5 inline-block h-[19px] w-0.5 bg-blue-600 align-[-3px] dark:bg-sky-300"
                      animate={{ opacity: [1, 0, 1] }}
                      transition={{ duration: 0.9, repeat: Infinity }}
                    />
                  )}
                </div>

                <Link
                  href="/convert"
                  className="inline-flex h-[42px] shrink-0 items-center gap-2 rounded-[10px] bg-[#0B132B] px-[18px] text-[15px] font-semibold text-white transition hover:bg-blue-950 dark:bg-white dark:text-[#0B132B] dark:hover:bg-blue-50"
                >
                  Create <ArrowIcon />
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      <div
        ref={crowdRef}
        className="pointer-events-none absolute bottom-0 left-0 right-0 z-[3] h-[40vh] overflow-hidden"
        aria-hidden="true"
      />
    </section>
  );
}

export default HeroSection;
