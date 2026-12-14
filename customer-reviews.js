

siteContent.then(({ reviews }) => {
    const reviewsContainer = document.querySelector('.reviews-scroll-container');


    if (reviewsContainer) {

        // Add Scroll Buttons - Append to the main section to allow positioning outside
        const section = document.querySelector('.customer-reviews');
        // We still need wrapper for scrolling logic
        const wrapper = document.querySelector('.reviews-wrapper');

        const btnLeft = document.createElement('button');
        btnLeft.className = 'scroll-btn scroll-left';
        btnLeft.innerHTML = '<i class="fas fa-chevron-left"></i>';
        btnLeft.ariaLabel = 'Scroll Left';

        const btnRight = document.createElement('button');
        btnRight.className = 'scroll-btn scroll-right';
        btnRight.innerHTML = '<i class="fas fa-chevron-right"></i>';
        btnRight.ariaLabel = 'Scroll Right';

        section.appendChild(btnLeft);
        section.appendChild(btnRight);

        // Scroll Handlers
        const handleScroll = (direction) => {
            isAutoScrolling = false; // Pause auto-scoll immediately
            const scrollAmount = direction === 'left' ? -350 : 350;
            wrapper.scrollBy({ left: scrollAmount, behavior: 'smooth' });

            // Resume auto-scroll after interaction (if mouse leaves)
            // We don't force resume here because if mouse is over section, it should stay paused
        };

        btnLeft.addEventListener('click', () => handleScroll('left'));
        btnRight.addEventListener('click', () => handleScroll('right'));

        // Auto Scroll Logic
        let isAutoScrolling = true;
        let animationFrameId;
        let inView = false;

        function autoScroll() {
            if (isAutoScrolling && inView) {
                // Adjust speed locally if needed
                wrapper.scrollLeft += 1;

                // Reset loop
                if (wrapper.scrollLeft >= (wrapper.scrollWidth - wrapper.clientWidth - 2)) {
                    wrapper.scrollLeft = 0;
                }
            }
            animationFrameId = requestAnimationFrame(autoScroll);
        }

        // Move only while the section is on screen
        new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }).observe(section);

        // Start auto scroll
        animationFrameId = requestAnimationFrame(autoScroll);

        // Pause on hover (Section-wide to include buttons)
        section.addEventListener('mouseenter', () => {
            isAutoScrolling = false;
        });

        section.addEventListener('mouseleave', () => {
            isAutoScrolling = true;
        });

        // Touch handling (Mobile)
        section.addEventListener('touchstart', () => {
            isAutoScrolling = false;
        });

        section.addEventListener('touchend', () => {
            setTimeout(() => { isAutoScrolling = true; }, 2000);
        });

        shown(reviews).forEach(({ src }) => {
            const card = document.createElement('div');
            // Removed 'fade-up' to avoid visibility issues if observer misses them
            card.className = 'review-card visible';
            card.innerHTML = '<div class="review-image-wrapper"><img alt="Customer Review" loading="lazy" decoding="async"></div>';
            const img = card.querySelector('img');
            img.src = photoUrl(src, 'thumb');
            img.onclick = () => openLightbox(photoUrl(src, 'full'));
            reviewsContainer.appendChild(card);
        });
    } else {
        console.error('CRITICAL: .reviews-scroll-container NOT FOUND in DOM');
    }

    // Lightbox functionality
    let lightbox = document.querySelector('.lightbox');
    if (!lightbox) {
        lightbox = document.createElement('div');
        lightbox.className = 'lightbox hidden';
        lightbox.innerHTML = `
            <span class="lightbox-close">&times;</span>
            <img class="lightbox-img" src="" alt="Full Screen Review">
        `;
        document.body.appendChild(lightbox);
    }

    window.openLightbox = function (src) {
        if (!src) return;
        const lightboxImg = lightbox.querySelector('.lightbox-img');
        lightboxImg.src = src;
        lightbox.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    };

    const closeBtn = lightbox.querySelector('.lightbox-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            lightbox.classList.add('hidden');
            document.body.style.overflow = 'auto';
        });
    }

    lightbox.addEventListener('click', (e) => {
        if (e.target === lightbox) {
            lightbox.classList.add('hidden');
            document.body.style.overflow = 'auto';
        }
    });
});
