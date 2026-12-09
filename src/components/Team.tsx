import Image from 'next/image'
import { team } from '@/lib/content'
import Reveal from './Reveal'

export default function Team() {
  return (
    <section id="equipo" className="relative border-y border-edge bg-soft/60">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">Equipo</p>
          <h2 className="mt-2 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">
            Las personas detrás del código
          </h2>
          <p className="mt-4 max-w-2xl text-muted">
            Un equipo pequeño, cercano y en formación continua, que construye y acompaña cada proyecto.
          </p>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {team.map((member, i) => (
            <Reveal key={member.key} delay={i * 80}>
              <article className="h-full rounded-2xl border border-edge bg-surface p-6">
                <Image
                  src={member.image}
                  alt={`Fotografía de ${member.name}`}
                  width={640}
                  height={640}
                  sizes="(max-width: 640px) 100vw, 320px"
                  loading="lazy"
                  className="h-40 w-40 rounded-2xl object-cover"
                />
                <h3 className="mt-5 text-lg font-bold tracking-tight text-fg">{member.name}</h3>
                <p className="mt-1 text-sm font-semibold text-primary">{member.role}</p>
                <p className="mt-3 text-sm leading-relaxed text-muted">{member.bio}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {member.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-primary/10 px-2 py-1 font-mono text-[11px] text-accent"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
