import type { Metadata } from "next";
import { JobCard } from "@/components/landing/v2/careers/JobCard";
import { CAREERS_EMAIL, jobs } from "@/lib/careers/jobs";

export const metadata: Metadata = {
  title: "Careers",
  description:
    "Help us build a better post-purchase experience. SafeReceipts is rethinking how technology can improve the retail experience for businesses and their customers.",
};

export default function CareersPage() {
  const hasOpenings = jobs.length > 0;

  return (
    <main className="min-h-screen bg-background">
      <section className="relative overflow-hidden pb-24 pt-32 lg:pb-32 lg:pt-40">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_0%,rgba(0,85,255,0.06),transparent_55%)]" />

        <div className="container mx-auto px-6 md:px-12">
          <div className="mx-auto max-w-3xl text-center">
            <p className="mb-6 text-xs font-semibold uppercase tracking-[0.25em] text-foreground/40">
              Careers
            </p>
            <h1 className="mb-6 font-display text-4xl font-bold tracking-tighter text-foreground md:text-5xl">
              Help us build a better post-purchase experience.
            </h1>
            <div className="space-y-5 text-lg leading-relaxed text-foreground/70 md:text-xl">
              <p>
                At SafeReceipts, we&apos;re rethinking how technology can improve
                the retail experience for businesses and their customers.
              </p>
              <p>
                We&apos;re looking for motivated, curious, and entrepreneurial
                people who are excited to solve problems, challenge the status
                quo, and help turn ideas into impact.
              </p>
              <p>
                Whether your strengths are in engineering, marketing, product,
                customer success, or operations, we&apos;d love to hear from you.
              </p>
            </div>
          </div>

          <div className="mx-auto mt-16 max-w-3xl text-center lg:mt-24">
            <h2 className="mb-8 font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl">
              Open roles
            </h2>
            {hasOpenings ? (
              <div className="border-t border-foreground/10 text-left">
                {jobs.map((job) => (
                  <JobCard key={job.slug} job={job} />
                ))}
              </div>
            ) : null}

            <div className={hasOpenings ? "mt-16" : undefined}>
              <h3 className="font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                Interested in joining us?
              </h3>
              <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-foreground/70 md:text-lg">
                Send us your CV and a short introduction about yourself and how
                you&apos;d like to contribute.
              </p>
              <a
                href={`mailto:${CAREERS_EMAIL}`}
                className="mt-4 inline-block font-semibold text-primary transition-opacity hover:opacity-80"
              >
                {CAREERS_EMAIL}
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
