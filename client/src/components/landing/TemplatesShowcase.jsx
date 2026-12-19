import { useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { Sparkles } from 'lucide-react';
import Button from '../ui/Button';
import TemplateThumbnail from '../templates/TemplateThumbnail';
import { RESUME_TEMPLATES } from '../../constants/templates';

gsap.registerPlugin(ScrollTrigger, useGSAP);

const TemplatesShowcase = () => {
  const sectionRef = useRef(null);
  const headingRef = useRef(null);
  const containerRef = useRef(null);
  const trackRef = useRef(null);
  const progressRef = useRef(null);

  useGSAP(() => {
    const section = sectionRef.current;
    const heading = headingRef.current;
    const container = containerRef.current;
    const track = trackRef.current;
    const progressBar = progressRef.current;

    if (!section || !container || !track) return;

    const getDistance = () =>
      Math.max(0, track.scrollWidth - container.clientWidth);

    const getNavOffset = () => {
      const nav = document.querySelector('nav');
      const measured = nav ? Math.round(nav.getBoundingClientRect().height) : 0;
      return measured > 0 ? Math.min(measured, 88) : (window.innerWidth >= 768 ? 80 : 64);
    };

    const mm = gsap.matchMedia();

    // Desktop & Tablet: Pinned Horizontal ScrollTrigger (respecting reduced motion)
    mm.add(
      {
        isDesktop: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
        isTablet: '(min-width: 768px) and (max-width: 1023px) and (prefers-reduced-motion: no-preference)',
      },
      (context) => {
        const { isDesktop, isTablet } = context.conditions;
        if (!isDesktop && !isTablet) return;

        const entranceCards = gsap.utils.toArray('.template-card-entrance', track);

        // 1. Heading entrance animation (separate wrapper, clears transform so no conflict)
        if (heading) {
          gsap.fromTo(
            heading,
            { opacity: 0, y: 40 },
            {
              opacity: 1,
              y: 0,
              duration: 0.8,
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: section,
                start: 'top 85%',
                once: true,
              },
            }
          );
        }

        // 2. Card entrance animation (on .template-card-entrance wrapper)
        if (entranceCards.length > 0) {
          gsap.fromTo(
            entranceCards,
            { opacity: 0, y: 50, scale: 0.95 },
            {
              opacity: 1,
              y: 0,
              scale: 1,
              duration: 0.7,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: container,
                start: 'top 88%',
                once: true,
              },
            }
          );
        }

        // 3. Pinned Horizontal Scroll + Synchronized Progress Bar
        // Reset x before measuring so scrollWidth/getDistance is exact
        gsap.set(track, { x: 0 });
        if (progressBar) gsap.set(progressBar, { scaleX: 0 });

        let horizontalTween = null;

        const initHorizontalScroll = () => {
          const distance = getDistance();
          if (horizontalTween || distance <= 0) return;

          horizontalTween = gsap.to(track, {
            x: () => -getDistance(),
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: () => {
                const navH = getNavOffset();
                return section.offsetHeight <= window.innerHeight - navH
                  ? `top ${navH}px`
                  : 'center center';
              },
              end: () => `+=${getDistance()}`,
              pin: true,
              pinSpacing: true,
              scrub: 0.6,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              markers: false,
              onUpdate: (self) => {
                if (progressBar) {
                  gsap.set(progressBar, { scaleX: self.progress });
                }
              },
            },
          });
        };

        initHorizontalScroll();

        // If dimensions weren't ready on initial pass, re-check once layout settles
        const observer = typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => {
              if (!horizontalTween && getDistance() > 0) {
                initHorizontalScroll();
              }
              ScrollTrigger.refresh();
            })
          : null;

        if (observer) {
          observer.observe(container);
          observer.observe(track);
        }

        return () => {
          observer?.disconnect();
          horizontalTween?.scrollTrigger?.kill();
          horizontalTween?.kill();
        };
      }
    );

    // Mobile (<768px): Native touch scroll + CSS snap, vertical scroll untouched
    mm.add('(max-width: 767px) and (prefers-reduced-motion: no-preference)', () => {
      gsap.set(track, { clearProps: 'transform' });
      const entranceCards = gsap.utils.toArray('.template-card-entrance', track);

      if (heading) {
        gsap.fromTo(
          heading,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.7,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: section, start: 'top 88%', once: true },
          }
        );
      }

      if (entranceCards.length > 0) {
        gsap.fromTo(
          entranceCards,
          { opacity: 0, y: 30, scale: 0.96 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: 0.6,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: container, start: 'top 90%', once: true },
          }
        );
      }
    });

    // Reduced motion preference
    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set([heading, '.template-card-entrance'], { opacity: 1, y: 0, scale: 1 });
      gsap.set(track, { x: 0 });
      if (progressBar) gsap.set(progressBar, { scaleX: 1 });
    });

    let rafId = null;
    const scheduleRefresh = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => ScrollTrigger.refresh());
    };

    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleRefresh);
    }

    const handleLoad = () => scheduleRefresh();
    window.addEventListener('load', handleLoad);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('load', handleLoad);
      mm.revert();
    };
  }, { scope: sectionRef });

  // Sync progress bar for mobile native horizontal touch scrolling
  const handleNativeScroll = () => {
    const container = containerRef.current;
    const progressBar = progressRef.current;
    if (!container || !progressBar || window.innerWidth >= 768) return;
    const maxScroll = container.scrollWidth - container.clientWidth;
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, container.scrollLeft / maxScroll)) : 1;
    gsap.set(progressBar, { scaleX: ratio });
  };

  // GSAP card hover animation on dedicated inner wrapper
  const handleCardEnter = (e) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    gsap.to(e.currentTarget, {
      scale: 1.04,
      y: -8,
      duration: 0.3,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  };

  const handleCardLeave = (e) => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    gsap.to(e.currentTarget, {
      scale: 1,
      y: 0,
      duration: 0.3,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  };

  return (
    <section
      id="templates"
      ref={sectionRef}
      className="app-beige-section py-4 sm:py-5 lg:py-6 border-y border-[var(--color-border)] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Heading (outside animated horizontal track) */}
        <div ref={headingRef} className="text-center mb-2.5 lg:mb-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[var(--color-surface)] border border-[var(--color-secondary-border)] text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)] text-xs font-semibold mb-1.5 shadow-sm">
            <Sparkles size={13} className="text-[var(--color-secondary)]" />
            Templates
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-[var(--color-heading)] mb-1">
            10 Professional Templates
          </h2>
          <p className="text-xs sm:text-sm text-[var(--color-body)] max-w-2xl mx-auto">
            ATS-optimized, color-customizable templates designed to make your resume stand out.
          </p>
        </div>

        {/* Gallery Viewport */}
        <div
          ref={containerRef}
          onScroll={handleNativeScroll}
          className="w-full relative overflow-x-auto md:overflow-hidden snap-x md:snap-none snap-mandatory scrollbar-hide py-1.5"
        >
          {/* Single Horizontal Flex Track */}
          <div
            ref={trackRef}
            className="flex flex-nowrap w-max gap-6 will-change-transform px-1"
          >
            {RESUME_TEMPLATES.map(({ id, name, color, desc, badge }) => (
              /* Wrapper 1: Entrance animation */
              <div
                key={id}
                className="template-card-entrance flex-shrink-0 w-[72vw] max-w-[244px] sm:w-[228px] md:w-[240px] lg:w-[244px] xl:w-[258px] snap-start"
              >
                {/* Wrapper 2: Hover animation */}
                <Link
                  to="/register"
                  onMouseEnter={handleCardEnter}
                  onMouseLeave={handleCardLeave}
                  onFocus={handleCardEnter}
                  onBlur={handleCardLeave}
                  className="template-card-hover block rounded-2xl p-2 bg-[var(--color-surface)] border-2 border-[var(--color-border)] hover:border-[#C6A15B] focus-visible:border-[#C6A15B] shadow-[var(--shadow-card)] hover:shadow-[0_14px_32px_rgba(198,161,91,0.25),0_6px_18px_rgba(41,35,33,0.08)] focus-visible:shadow-[0_14px_32px_rgba(198,161,91,0.25)] transition-[border-color,box-shadow] duration-300 outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)]"
                >
                  {/* Untouched Template Preview */}
                  <div className="aspect-[3/4] rounded-xl border border-[var(--color-border)] overflow-hidden mb-1.5 relative">
                    <TemplateThumbnail templateId={id} color={color} />
                    {badge && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--gradient-gold)] text-[#292321] shadow-sm">
                        {badge}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[var(--color-heading)] text-center truncate">
                    {name}
                  </p>
                  <p className="text-xs text-[var(--color-body)] text-center mt-0.5 line-clamp-1">
                    {desc}
                  </p>
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Synchronized Horizontal Scroll Progress Bar */}
        <div className="mt-3 flex justify-center">
          <div
            className="w-[36%] min-w-[180px] max-w-md h-[3px] rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--color-border)' }}
            aria-hidden="true"
          >
            <div
              ref={progressRef}
              className="w-full h-full rounded-full"
              style={{
                background: 'linear-gradient(135deg, #C6A15B 0%, #DFC690 100%)',
                transformOrigin: 'left center',
                transform: 'scaleX(0)',
              }}
            />
          </div>
        </div>

        {/* CTA */}
        <div className="text-center mt-3">
          <Link to="/register">
            <Button variant="primary" size="md">
              Try All Templates Free
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default TemplatesShowcase;
