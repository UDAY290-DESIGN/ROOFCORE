
export default function Footer() {
    return (
        <footer className="bg-slate-950 text-white px-6 py-12">
            <div className="max-w-7xl mx-auto">

                <div className="grid md:grid-cols-3 gap-10">

                    
                    <div>
                        <h2 className="text-2xl font-bold tracking-wider">
                            ROOF<span className="text-emerald-300">CORE</span>
                        </h2>

                        <p className="mt-4 leading-relaxed text-slate-300">
                            Reliable commercial roofing and rooftop solar
                            solutions for modern industrial facilities.
                        </p>
                    </div>

                   
                    <div>
                        <h3 className="text-lg font-semibold mb-4">
                            Quick Links
                        </h3>

                        <ul className="space-y-3 text-slate-300">
                            <li><a href="#home" className="transition hover:text-emerald-300">Home</a></li>
                            <li><a href="#services" className="transition hover:text-emerald-300">Services</a></li>
                            <li><a href="#about" className="transition hover:text-emerald-300">About</a></li>
                            <li><a href="#projects" className="transition hover:text-emerald-300">Projects</a></li>
                            <li><a href="#contact" className="transition hover:text-emerald-300">Contact</a></li>
                        </ul>
                    </div>

                   
                    <div>
                        <h3 className="text-lg font-semibold mb-4">
                            Our Services
                        </h3>

                        <ul className="space-y-3 text-slate-300">
                            <li>Roof Replacement</li>
                            <li>Elastomeric Roof Coatings</li>
                            <li>Rooftop Solar Installation</li>
                        </ul>
                    </div>

                </div>

                <div className="mt-10 border-t border-white/10 pt-6 text-center text-slate-400 text-sm">
                    © 2026 ROOFCORE. All rights reserved.
                </div>

            </div>
        </footer>
    );
}
