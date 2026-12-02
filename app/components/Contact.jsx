
export default function Contact() {
    return (
        <section id="contact" className="bg-slate-950 text-white py-24 px-6">
            <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-16">

                
                <div>
                    <p className="text-emerald-300 font-semibold tracking-widest mb-4">
                        GET IN TOUCH
                    </p>

                    <h2 className="text-4xl md:text-5xl font-bold mb-6">
                        Let's Discuss Your Next Project
                    </h2>

                    <p className="text-slate-300 leading-relaxed">
                        Looking for reliable commercial roofing or rooftop solar
                        solutions? Contact our team and let's find the right
                        solution for your facility.
                    </p>
                </div>

               
                <div className="rounded-2xl border border-white/10 bg-[#102132] p-8 shadow-xl shadow-black/20">
                    <h3 className="text-2xl font-semibold mb-6">
                        Contact Information
                    </h3>

                    <div className="space-y-5 text-slate-300">
                        <p>📍 Location: Bengaluru, India</p>
                        <p>📧 Email: info@roofcore.com</p>
                        <p>📞 Phone: +91 98765 43210</p>
                    </div>
                </div>

            </div>
        </section>
    );
}
