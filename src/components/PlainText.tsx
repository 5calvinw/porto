import Link from "next/link";
import { achievements, channelOf, channels, experience, log, me, parentOf, pathOf, projects } from "@/content";

/**
 * The real document. Search engines, screen readers and the text version read
 * this; in TV mode it is visually hidden and the TV draws the same content.
 */
export function PlainText({ path }: { path: string }) {
  const channel = channelOf(path);
  const project = projects.find((p) => path === `/projects/${p.slug}`);
  const achievement = achievements.find((a) => path === `/achievements/${a.slug}`);
  const nextAchievement =
    achievement && achievements[(achievements.indexOf(achievement) + 1) % achievements.length];
  const parent = parentOf(path);
  const next = project
    ? projects[(projects.indexOf(project) + 1) % projects.length]
    : undefined;

  return (
    <>
      <nav aria-label="Channels" className={channel ? "nav-section" : undefined}>
        {channel > 0 && <Link href={parent.href}>{parent.label}</Link>}
        {channels.map((c, i) => (
          <Link
            key={c.slug}
            href={`/${c.slug}`}
            className="nav-channel"
            aria-current={channel === i + 1 ? "page" : undefined}
          >
            {c.label}
          </Link>
        ))}
      </nav>
      <main>
        {project ? (
          <>
            <h1>{project.name}</h1>
            <p className="award">{project.award}</p>
            <p>{project.what}</p>
            <Facts rows={project.facts} />
            {project.credit && <p>{project.credit}</p>}
            <p>
              <a href={project.href}>View on GitHub</a>
            </p>
            {next && (
              <p>
                <Link href={`/projects/${next.slug}`}>Next: {next.name}</Link>
              </p>
            )}
          </>
        ) : achievement && nextAchievement ? (
          <>
            <h1>{achievement.title}</h1>
            <p className="award">
              {achievement.rank === "star" ? "★" : `${achievement.rank} place,`} {achievement.when}
            </p>
            {achievement.story.map((p) => (
              <p key={p}>{p}</p>
            ))}
            {achievement.photos.map((p) => (
              <img key={p.src} src={p.src} width={p.w} height={p.h} alt={p.alt} loading="lazy" />
            ))}
            <p>
              <Link href={`/achievements/${nextAchievement.slug}`}>Next: {nextAchievement.title}</Link>
            </p>
          </>
        ) : (
          <Section channel={channel} />
        )}
        {channel > 0 && !project && !achievement && channel < channels.length && (
          <p>
            <Link href={pathOf(channel + 1)}>Next: {channels[channel].label}</Link>
          </p>
        )}
      </main>
    </>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl>
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ channel }: { channel: number }) {
  switch (channel) {
    case 1:
      return (
        <>
          <h1>Me</h1>
          {[me.banner, me.portrait].map((p) => (
            <img key={p.src} src={p.src} width={p.w} height={p.h} alt={p.alt} loading="lazy" />
          ))}
          <p>{me.bio}</p>
          <Facts rows={me.facts} />
          <ul>
            {me.links.map((l) => (
              <li key={l.href}>
                <a href={l.href}>
                  {l.label}: {l.value}
                </a>
              </li>
            ))}
          </ul>
        </>
      );
    case 2:
      return (
        <>
          <h1>Experience</h1>
          {experience.map((e) => (
            <section key={e.role}>
              <h2>{e.role}</h2>
              <p>
                {e.org}, {e.when}
              </p>
              <p>{e.what}</p>
            </section>
          ))}
        </>
      );
    case 3:
      return (
        <>
          <h1>Projects</h1>
          {projects.map((p) => (
            <section key={p.slug}>
              <h2>
                <Link href={`/projects/${p.slug}`}>{p.name}</Link>
              </h2>
              <p className="award">{p.award}</p>
              <p>{p.what}</p>
            </section>
          ))}
        </>
      );
    case 4:
      return (
        <>
          <h1>Achievements</h1>
          <ul>
            {achievements.map((a) => (
              <li key={a.slug}>
                <Link href={`/achievements/${a.slug}`}>
                  {a.rank === "star" ? "★" : a.rank} {a.title}
                </Link>
                , {a.when}
              </li>
            ))}
          </ul>
        </>
      );
    case 5:
      return (
        <>
          <h1>Log</h1>
          <Facts rows={log.map((l) => [l.when, l.what])} />
        </>
      );
    default:
      return (
        <>
          <h1>{me.name}</h1>
          <p>{me.bio}</p>
        </>
      );
  }
}
