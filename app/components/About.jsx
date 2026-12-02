
export default function About() {
  return (
    <section
      id="about"
      className="bg-[#07111f] px-6 py-24 lg:px-16"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-16 lg:grid-cols-2">

        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-emerald-300">
            About Our Company
          </p>

          <h2 className="mt-5 text-4xl font-bold leading-tight text-white sm:text-5xl">
            Protecting Industrial Roofs.
            <span className="block text-emerald-300">
              Building a Better Energy Future.
            </span>
          </h2>

          <p className="mt-7 text-lg leading-8 text-slate-300">
            We provide commercial roofing and rooftop solar
            solutions designed for industrial facilities.
            Our goal is to help businesses protect their
            buildings and make better use of their rooftops.
          </p>

          <p className="mt-5 leading-8 text-slate-300">
            From replacing aging flat roofs to applying
            protective coatings and installing rooftop
            solar systems, we bring these solutions together
            under one platform.
          </p>

          <a
            href="#contact"
            className="mt-9 inline-flex rounded-lg bg-emerald-400 px-7 py-4 font-bold text-[#06231c] transition hover:bg-emerald-300"
          >
            Talk to Our Team →
          </a>
        </div>
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#102132] p-8 text-white shadow-2xl shadow-black/20 sm:p-12">

          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" />

          <div className="relative">
            <p className="text-sm font-semibold tracking-widest text-emerald-400">
              OUR APPROACH
            </p>

            <h3 className="mt-5 text-3xl font-bold">
              One Roof. Multiple Solutions.
            </h3>

            <p className="mt-4 leading-7 text-slate-300">
              We focus on three important areas of industrial
              building improvement.
            </p>

            <div className="mt-10 space-y-6">

              <div className="flex items-start gap-5">
                <span className="text-3xl">🏗️</span>
                <div>
                  <h4 className="font-bold">Roofing</h4>
                  <p className="mt-1 text-sm text-slate-300">
      
                    Reliable commercial roof replacement.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-5">
                <span className="text-3xl">🛡️</span>
                <div>
                  <h4 className="font-bold">Protection</h4>
                  <p className="mt-1 text-sm text-slate-300">
                    Protective elastomeric roof coatings.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-5">
                <span className="text-3xl">☀️</span>
                <div>
                  <h4 className="font-bold">Solar Energy</h4>
                  <p className="mt-1 text-sm text-slate-300">
                    Rooftop solar installation solutions.
                  </p>
                </div>
              </div>

            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
