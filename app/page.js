"use client";

import { useEffect, useState } from "react";
import About from "./components/About";
import Projects from "./components/Project";
import Contact from "./components/Contact";
import Quote from "./components/Quote";
import Footer from "./components/Footer";

export default function Home() {
  const [services, setServices] = useState([]);

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL;
        if (!apiBaseUrl) {
          throw new Error("NEXT_PUBLIC_API_URL is not set. Add it to .env.local and restart the dev server.");
        }

        const fetchPage = async (page) => {
          const response = await fetch(`${apiBaseUrl}/api/services?page=${page}&pageSize=100`);
          if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Services request failed (${response.status}): ${errorText.slice(0, 200)}`);
          }

          const contentType = response.headers.get("content-type") || "";
          if (!contentType.includes("application/json")) {
            const responseText = await response.text();
            throw new Error(`Expected JSON from /api/services but received: ${responseText.slice(0, 200)}`);
          }

          const result = await response.json();
          if (!result.success || !Array.isArray(result.data)) {
            throw new Error("The services response had an unexpected format.");
          }
          return {
            services: result.data,
            hasMore: response.headers.get("X-Has-More") === "true",
          };
        };

        const allServices = [];
        let page = 1;
        let hasMore;
        do {
          const servicePage = await fetchPage(page);
          allServices.push(...servicePage.services);
          hasMore = servicePage.hasMore;
          page += 1;
        } while (hasMore);
        setServices(allServices);
      } catch (error) {
        console.error("Error fetching services:", error);
      }
    };

    fetchServices();
  }, []);

  return (
    <main id="home" className="min-h-screen bg-[#07111F] text-slate-100">
      <nav className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#07111F]/90 px-6 py-5 backdrop-blur-xl lg:px-16">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          ROOF<span className="text-emerald-400">CORE.</span>
        </h1>

        <div className="hidden items-center gap-8 text-sm font-medium text-slate-300 md:flex">
          <a href="#home" className="transition hover:text-emerald-300">
            Home
          </a>
          <a href="#services" className="transition hover:text-emerald-300">
            Services
          </a>
          <a href="#about" className="transition hover:text-emerald-300">
            About
          </a>
          <a href="#contact" className="transition hover:text-emerald-300">
            Contact
          </a>
        </div>

        <a
          href="#contact"
          className="rounded-lg bg-emerald-400 px-5 py-3 text-sm font-bold text-[#06231c] shadow-lg shadow-emerald-950/30 transition hover:bg-emerald-300"
        >
          Get a Quote →
        </a>
      </nav>

      <section className="relative overflow-hidden border-b border-white/5 bg-[radial-gradient(ellipse_at_78%_18%,rgba(16,185,129,0.13),transparent_35%),linear-gradient(135deg,#0b1b2b_0%,#07111f_60%,#091827_100%)] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 lg:grid-cols-2 lg:px-16 lg:py-32">
          <div>
            <p className="mb-6 text-sm font-semibold uppercase tracking-[0.25em] text-emerald-400">
              Commercial Roofing & Solar
            </p>

            <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              Protect Your Roof.
              <span className="block text-emerald-400">Power Your Future.</span>
            </h1>

            <p className="mt-7 max-w-xl text-lg leading-8 text-slate-300">
              Reliable commercial roofing, protective roof coatings, and rooftop solar
              solutions built for industrial facilities.
            </p>

            <div className="mt-9 flex flex-wrap gap-4">
              <a
                href="#contact"
                className="rounded-lg bg-emerald-400 px-7 py-4 font-bold text-[#06231c] shadow-xl shadow-emerald-950/30 transition hover:bg-emerald-300"
              >
                Request a Quote →
              </a>

              <a
                href="#services"
                className="rounded-lg border border-white/25 bg-white/[0.03] px-7 py-4 font-semibold text-white transition hover:border-white/50 hover:bg-white/10"
              >
                Explore Services
              </a>
            </div>
          </div>


          <div className="rounded-3xl border border-white/10 bg-[#0c2031]/85 p-8 shadow-2xl shadow-black/30 backdrop-blur sm:p-10">
            <p className="text-sm font-semibold tracking-widest text-emerald-400">
              BUILT FOR INDUSTRIAL FACILITIES
            </p>

            <h2 className="mt-5 text-3xl font-bold">Complete Roofing & Solar Solutions</h2>

            <div className="mt-9 space-y-4">
              <div className="rounded-xl border border-white/10 bg-white/5 p-5">
                <p className="text-sm text-emerald-400">01 / ROOFING</p>
                <h3 className="mt-2 text-xl font-semibold">Commercial Roof Replacement</h3>
                <p className="mt-2 text-sm text-slate-300">
                  Modern roofing solutions for large industrial buildings.
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-5">
                <p className="text-sm text-emerald-400">02 / PROTECTION</p>
                <h3 className="mt-2 text-xl font-semibold">Elastomeric Roof Coatings</h3>
                <p className="mt-2 text-sm text-slate-300">
                  Protective coatings for existing commercial roofs.
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/5 p-5">
                <p className="text-sm text-emerald-400">03 / ENERGY</p>
                <h3 className="mt-2 text-xl font-semibold">Rooftop Solar Installation</h3>
                <p className="mt-2 text-sm text-slate-300">
                  Solar solutions for industrial facilities.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="bg-[#0a1725] px-6 py-24 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-widest text-emerald-300">
              What We Do
            </p>

            <h2 className="mt-4 text-4xl font-bold text-white sm:text-5xl">
              Complete Solutions for Your Industrial Roof
            </h2>

            <p className="mt-5 text-lg leading-8 text-slate-300">
              From roof replacement to solar installation, we provide solutions for
              industrial facilities.
            </p>
          </div>

          <div className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service, index) => (
              <div
                key={service._id}
                className="group rounded-2xl border border-white/10 bg-[#102132] p-8 shadow-lg shadow-black/10 transition duration-300 hover:-translate-y-2 hover:border-emerald-400/50 hover:bg-[#13283a] hover:shadow-2xl hover:shadow-black/20"
              >
                <div className="flex items-center justify-between">
                  <span className="text-4xl font-bold text-emerald-300">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-4 py-2 text-xs font-bold text-emerald-200">
                    {service.category}
                  </span>
                </div>

                <h3 className="mt-8 text-2xl font-bold text-white">
                  {service.title}
                </h3>

                <p className="mt-4 leading-7 text-slate-300">{service.description}</p>

                <div className="mt-7 space-y-3">
                  {(Array.isArray(service.features) ? service.features : []).map((feature, featureIndex) => (
                    <p key={`${service._id || index}-feature-${featureIndex}`} className="flex items-center gap-3 text-sm text-slate-200">
                      <span className="text-emerald-300">✓</span>
                      {feature}
                    </p>
                  ))}
                </div>

                <a
                  href="#contact"
                  className="mt-8 inline-block font-semibold text-emerald-300 transition group-hover:text-emerald-200"
                >
                  Explore Service →
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>
      <About />
      <Projects />
      <Quote />
      <Contact />
      <Footer />
    </main>
  );
}

