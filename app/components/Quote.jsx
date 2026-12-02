
"use client";

import { useState } from "react";

export default function Quote() {
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();

        setLoading(true);
        setMessage("");
        setError(false);

        const formData = new FormData(e.currentTarget);
        const form = e.currentTarget;

        const quoteData = {
            name: formData.get("name"),
            email: formData.get("email"),
            phone: formData.get("phone"),
            service: formData.get("service"),
            description: formData.get("description")
        };

        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL}/api/quotes`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(quoteData)
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Something went wrong.");
            }

            setMessage("Your quote request has been submitted successfully!");
            form.reset();

        } catch (err) {
            setError(true);
            setMessage(err.message || "Unable to submit your request.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <section id="quote" className="bg-[#07111f] py-24 px-6">
            <div className="max-w-4xl mx-auto">

                <div className="text-center mb-12">
                    <p className="text-emerald-300 font-semibold tracking-widest mb-4">
                        REQUEST A QUOTE
                    </p>

                    <h2 className="text-4xl md:text-5xl font-bold text-white mb-4">
                        Tell Us About Your Project
                    </h2>

                    <p className="text-slate-300">
                        Share your requirements and our team will get back to you.
                    </p>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="grid md:grid-cols-2 gap-6"
                >

                    <input
                        type="text"
                        name="name"
                        placeholder="Your Name"
                        required
                        className="rounded-lg border border-white/15 bg-[#102132] p-4 text-white placeholder:text-slate-400 outline-none transition focus:border-emerald-300 focus:ring-2 focus:ring-emerald-300/20"
                    />

                    <input
                        type="email"
                        name="email"
                        placeholder="Email Address"
                        required
                        className="rounded-lg border border-white/15 bg-[#102132] p-4 text-white placeholder:text-slate-400 outline-none transition focus:border-emerald-300 focus:ring-2 focus:ring-emerald-300/20"
                    />

                    <input
                        type="tel"
                        name="phone"
                        placeholder="Phone Number"
                        required
                        className="rounded-lg border border-white/15 bg-[#102132] p-4 text-white placeholder:text-slate-400 outline-none transition focus:border-emerald-300 focus:ring-2 focus:ring-emerald-300/20"
                    />

                    <select
                        name="service"
                        required
                        defaultValue=""
                        className="rounded-lg border border-white/15 bg-[#102132] p-4 text-white outline-none transition focus:border-emerald-300 focus:ring-2 focus:ring-emerald-300/20"
                    >
                        <option value="" disabled>Select a Service</option>
                        <option value="Roof Replacement">Roof Replacement</option>
                        <option value="Elastomeric Roof Coating">Elastomeric Roof Coating</option>
                        <option value="Rooftop Solar Installation">Rooftop Solar Installation</option>
                    </select>

                    <textarea
                        name="description"
                        placeholder="Tell us about your project..."
                        rows="5"
                        required
                        className="md:col-span-2 rounded-lg border border-white/15 bg-[#102132] p-4 text-white placeholder:text-slate-400 outline-none transition focus:border-emerald-300 focus:ring-2 focus:ring-emerald-300/20"
                    />

                    <button
                        type="submit"
                        disabled={loading}
                        className="md:col-span-2 rounded-lg bg-emerald-400 py-4 font-bold text-[#06231c] transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:bg-slate-600 disabled:text-slate-300"
                    >
                        {loading ? "Submitting..." : "Submit Request"}
                    </button>

                    {message && (
                        <p
                            role="status"
                            className={`md:col-span-2 text-center font-medium ${
                                error ? "text-rose-300" : "text-emerald-300"
                            }`}
                        >
                            {message}
                        </p>
                    )}

                </form>
            </div>
        </section>
    );
}
