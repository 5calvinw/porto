import Link from "next/link";
import {
  achievements,
  channelOf,
  channels,
  experience,
  log,
  me,
  parentOf,
  pathOf,
  projects,
  type Achievement,
  type Photo,
} from "@/content";

/**
 * The real document. Search engines, screen readers and the text version read
 * this; in TV mode it is visually hidden and the TV draws the same content.
 */
export function PlainText({ path }: { path: string }) {
  const channel = channelOf(path);
  const parent = parentOf(path);

  const nav = (
    <nav aria-label="Channels" className={channel ? "nav-section" : "nav-home"}>
      {channel > 0 && (
        <>
          <Link href="/" className="brand only-text">
            {me.name}
          </Link>
          <Link href={parent.href} className="only-tv">
            {parent.label}
          </Link>
        </>
      )}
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
  );
  const main = (
    <main>
      <Page path={path} channel={channel} />
    </main>
  );

  // The home page introduces Calvin first, then offers the channels.
  return channel ? (
    <>
      {nav}
      {main}
    </>
  ) : (
    <>
      {main}
      {nav}
    </>
  );
}

function Page({ path, channel }: { path: string; channel: number }) {
  const project = projects.find((p) => path === `/projects/${p.slug}`);
  if (project) {
    const next = projects[(projects.indexOf(project) + 1) % projects.length];
    return (
      <>
        <h1>{project.name}</h1>
        <p className="award">{project.award}</p>
        <p className="lead">{project.what}</p>
        <Facts rows={project.facts} />
        {project.credit && <p className="note">{project.credit}</p>}
        <div className="rows">
          <a href={project.href}>
            <span>Code</span> <span>GitHub</span>
          </a>
          <Next href={`/projects/${next.slug}`} label={next.name} />
        </div>
      </>
    );
  }

  const achievement = achievements.find((a) => path === `/achievements/${a.slug}`);
  if (achievement) {
    const next = achievements[(achievements.indexOf(achievement) + 1) % achievements.length];
    return (
      <>
        <h1 className="long">{achievement.title}</h1>
        <p className="placing">
          <Rank rank={achievement.rank} long /> <span>{achievement.when}</span>
        </p>
        {achievement.photos.length > 0 && (
          <div className="photos">
            {achievement.photos.map((p) => (
              <Picture key={p.src} photo={p} grow />
            ))}
          </div>
        )}
        {achievement.story.map((p) => (
          <p key={p}>{p}</p>
        ))}
        <div className="rows">
          <Next href={`/achievements/${next.slug}`} label={next.title} />
        </div>
      </>
    );
  }

  return (
    <>
      <Section channel={channel} />
      {channel > 0 && channel < channels.length && (
        <div className="rows">
          <Next href={pathOf(channel + 1)} label={channels[channel].label} />
        </div>
      )}
    </>
  );
}

function Next({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href}>
      <span>Next</span> <span>{label}</span>
    </Link>
  );
}

function Rank({ rank, long = false }: { rank: Achievement["rank"]; long?: boolean }) {
  return (
    <span className="rank" data-rank={rank}>
      {rank === "star" ? "★" : long ? `${rank} place` : rank}
    </span>
  );
}

function Picture({ photo, grow = false, className }: { photo: Photo; grow?: boolean; className?: string }) {
  const { src, w, h, alt } = photo;
  // Photos in a row grow in proportion to their shape, so they end up one height.
  const style = grow ? { flex: `${(w / h).toFixed(3)} 1 ${Math.round((w / h) * 200)}px` } : undefined;
  return (
    // The frame is what the layout sizes. The image only fills its width, so it can't be stretched.
    <div className={className} style={style}>
      {/* Already sized and compressed, and the TV loads the same file. */}
      <img src={src} width={w} height={h} alt={alt} loading="lazy" />
    </div>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl>
      {rows.map(([k, v]) => (
        <div key={k + v}>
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
          <Picture photo={me.banner} className="banner" />
          <div className="intro">
            <p className="lead">{me.bio}</p>
            <Picture photo={me.portrait} className="portrait" />
          </div>
          <Facts rows={me.facts} />
          <div className="rows">
            {me.links.map((l) => (
              <a key={l.href} href={l.href}>
                <span>{l.label}</span> <span>{l.value}</span>
              </a>
            ))}
          </div>
        </>
      );
    case 2:
      return (
        <>
          <h1>Experience</h1>
          {experience.map((e) => (
            <section key={e.role} className="job">
              <p className="when">{e.when}</p>
              <div>
                <h2>{e.role}</h2>
                <p className="note">{e.org}</p>
                <p>{e.what}</p>
              </div>
            </section>
          ))}
        </>
      );
    case 3:
      return (
        <>
          <h1>Projects</h1>
          {projects.map((p) => (
            <section key={p.slug} className="project">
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
          <ul className="wins">
            {achievements.map((a) => (
              <li key={a.slug}>
                <Link href={`/achievements/${a.slug}`}>
                  <Rank rank={a.rank} /> <span>{a.title}</span> <span className="when">{a.when}</span>
                </Link>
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
          <p className="lead">{me.bio}</p>
        </>
      );
  }
}
