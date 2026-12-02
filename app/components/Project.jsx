
const projects = [
    {
        id: 1,
        category: "ROOF REPLACEMENT",
        title: "Industrial Warehouse Roof",
        description:
            "A commercial roofing replacement project designed to protect a large industrial facility.",
        image: "/projects/roof-replacement.jpg",
    },
    {
        id: 2,
        category: "ROOF COATING",
        title: "Commercial Roof Restoration",
        description:
            "A protective coating solution to improve the durability of an existing flat roof.",
        image: "/projects/roof-coating.jpg",
    },
    {
        id: 3,
        category: "SOLAR INSTALLATION",
        title: "Industrial Rooftop Solar",
        description:
            "A rooftop solar installation designed to help an industrial facility generate electricity.",
        image: "/projects/roof-installation.jpeg",
    },
];

export default function Projects() {
    return (
        <section
            id="projects"
            className="bg-[#0a1725] px-6 py-24 lg:px-16"
        >
            <div className="mx-auto max-w-7xl">

        
                <div className="max-w-2xl">
                    <p className="text-sm font-bold uppercase tracking-widest text-emerald-300">
                        Our Projects
                    </p>

                    <h2 className="mt-4 text-4xl font-bold text-white sm:text-5xl">
                        Work That Makes a Difference
                    </h2>

                    <p className="mt-5 text-lg leading-8 text-slate-300">
                        Explore examples of commercial roofing,
                        roof restoration and rooftop solar solutions.
                    </p>
                </div>

                
                <div className="mt-14 grid gap-8 md:grid-cols-2 lg:grid-cols-3">

                    {projects.map((project) => (
                        <div
                            key={project.id}
                            className="group overflow-hidden rounded-2xl border border-white/10 bg-[#102132] shadow-lg shadow-black/10 transition duration-300 hover:-translate-y-2 hover:border-emerald-400/40 hover:shadow-2xl"
                        >

                            
                            <div className="h-56 overflow-hidden bg-slate-800">
                                <img
                                    src={project.image}
                                    alt={project.title}
                                    className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                                />
                            </div>

                           
                            <div className="p-7">

                                <p className="text-xs font-bold tracking-widest text-emerald-300">
                                    {project.category}
                                </p>

                                <h3 className="mt-3 text-2xl font-bold text-white">
                                    {project.title}
                                </h3>

                                <p className="mt-4 leading-7 text-slate-300">
                                    {project.description}
                                </p>

                                <a
                                    href="#contact"
                                    className="mt-7 inline-block font-semibold text-emerald-300 transition hover:text-emerald-200"
                                >
                                    Discuss Your Project →
                                </a>

                            </div>
                        </div>
                    ))}

                </div>
            </div>
        </section>
    );
}
