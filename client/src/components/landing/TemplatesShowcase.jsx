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

    const getScrollDistance = () =>
      Math.max(0, track.scrollWidth - container.clientWidth);

    const mm = gsap.matchMedia();

    // Desktop & Tablet: Pinned Horizontal ScrollTrigger (when reduced motion is off)
    mm.add(
      {
        isDesktop: '(min-width: 1024px) and (prefers-reduced-motion: no-preference)',
        isTablet: '(min-width: 768px) and (max-width: 1023px) and (prefers-reduced-motion: no-preference)',
      },
      (context) => {
        const { isDesktop, isTablet } = context.conditions;
        if (!isDesktop && !isTablet) return;

        const entranceCards = gsap.utils.toArray('.template-card-entrance', track);

        // 1. Heading entrance animation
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
                start: 'top 82%',
                once: true,
              },
            }
          );
        }

        // 2. Card entrance animation (staggered)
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
                start: 'top 85%',
                once: true,
              },
            }
          );
        }

        // 3. Pinned Horizontal Scroll + Synchronized Progress Bar
        const navOffset = 80;
        const fitsViewport = section.offsetHeight <= window.innerHeight - navOffset;
        const scrollDistance = getScrollDistance();

        if (scrollDistance > 0 && fitsViewport) {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: section,
              start: `top ${navOffset}px`,
              end: () => `+=${getScrollDistance()}`,
              pin: true,
              scrub: 0.8,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              pinSpacing: true,
              markers: false,
            },
          });

          tl.to(
            track,
            {
              x: () => -getScrollDistance(),
              ease: 'none',
            },
            0
          );

          if (progressBar) {
            tl.fromTo(
              progressBar,
              { scaleX: 0 },
              { scaleX: 1, ease: 'none' },
              0
            );
          }
        } else if (progressBar) {
          gsap.set(progressBar, { scaleX: 1 });
        }
      }
    );

    // Mobile (<768px): Native touch scroll + snap + subtle entrance
    mm.add('(max-width: 767px) and (prefers-reduced-motion: no-preference)', () => {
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
            scrollTrigger: { trigger: section, start: 'top 85%', once: true },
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
            scrollTrigger: { trigger: container, start: 'top 88%', once: true },
          }
        );
      }
    });

    // Reduced motion: ensure visible immediately
    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set([heading, '.template-card-entrance'], { opacity: 1, y: 0, scale: 1 });
      if (progressBar) gsap.set(progressBar, { scaleX: 1 });
    });

    // Refresh ScrollTrigger after fonts & resize
    let rafId = null;
    const scheduleRefresh = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => ScrollTrigger.refresh());
    };

    if (document.fonts?.ready) {
      document.fonts.ready.then(scheduleRefresh);
    }

    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(scheduleRefresh)
      : null;
    if (resizeObserver) {
      resizeObserver.observe(container);
      resizeObserver.observe(track);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      mm.revert();
    };
  }, { scope: sectionRef });

  // Sync progress bar for mobile touch scrolling without React re-renders
  const handleNativeScroll = () => {
    const container = containerRef.current;
    const progressBar = progressRef.current;
    if (!container || !progressBar || window.innerWidth >= 768) return;
    const maxScroll = container.scrollWidth - container.clientWidth;
    const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, container.scrollLeft / maxScroll)) : 1;
    gsap.set(progressBar, { scaleX: ratio });
  };

  // GSAP card hover animation on dedicated inner hover wrapper (zero React re-renders)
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
      className="app-beige-section py-6 lg:py-8 border-y border-[var(--color-border)] overflow-x-clip"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Centered Heading */}
        <div ref={headingRef} className="text-center mb-4 lg:mb-5">
          <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[var(--color-surface)] border border-[var(--color-secondary-border)] text-[var(--color-primary)] dark:text-[var(--color-secondary-soft)] text-xs font-semibold mb-2.5 shadow-sm">
            <Sparkles size={13} className="text-[var(--color-secondary)]" />
            Templates
          </div>
          <h2 className="text-2xl md:text-4xl font-bold text-[var(--color-heading)] mb-1.5">
            10 Professional Templates
          </h2>
          <p className="text-sm md:text-base text-[var(--color-body)] max-w-2xl mx-auto">
            ATS-optimized, color-customizable templates designed to make your resume stand out.
          </p>
        </div>

        {/* Horizontal Gallery Container */}
        <div
          ref={containerRef}
          onScroll={handleNativeScroll}
          className="w-full relative overflow-x-auto md:overflow-hidden snap-x md:snap-none snap-mandatory scroll-smooth scrollbar-hide py-3"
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
                className="template-card-entrance flex-shrink-0 w-[76vw] max-w-[264px] sm:w-[244px] md:w-[256px] lg:w-[264px] snap-start"
              >
                {/* Wrapper 2: Hover animation */}
                <Link
                  to="/register"
                  onMouseEnter={handleCardEnter}
                  onMouseLeave={handleCardLeave}
                  onFocus={handleCardEnter}
                  onBlur={handleCardLeave}
                  className="template-card-hover block rounded-2xl p-2.5 bg-[var(--color-surface)] border-2 border-[var(--color-border)] hover:border-[#C6A15B] focus-visible:border-[#C6A15B] shadow-[var(--shadow-card)] hover:shadow-[0_14px_32px_rgba(198,161,91,0.25),0_6px_18px_rgba(41,35,33,0.08)] focus-visible:shadow-[0_14px_32px_rgba(198,161,91,0.25)] transition-[border-color,box-shadow] duration-300 outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-secondary)]"
                >
                  {/* Untouched Template Preview */}
                  <div className="aspect-[3/4] rounded-xl border border-[var(--color-border)] overflow-hidden mb-2 relative">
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

        {/* Horizontal Scroll Progress Bar */}
        <div className="mt-4 flex justify-center">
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
        <div className="text-center mt-4">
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
