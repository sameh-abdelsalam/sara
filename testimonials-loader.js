// Testimonials - Random 6 Company Images Display
(function() {
    'use strict';
    
    let allImages = [];
    
    // Get 6 random images
    function getRandomImages() {
        const shuffled = [...allImages].sort(() => 0.5 - Math.random());
        return shuffled.slice(0, 6);
    }
    
    // Display images
    function displayImages() {
        const grid = document.getElementById('testimonialsGrid');
        if (!grid) {
            console.log('Testimonials grid not found');
            return;
        }
        
        // Fade out current images
        const currentItems = grid.querySelectorAll('.testimonial-item');
        currentItems.forEach(item => {
            item.style.opacity = '0';
            item.style.transform = 'scale(0.9)';
        });
        
        // Wait for fade out, then replace
        setTimeout(() => {
            grid.innerHTML = '';
            const randomImages = getRandomImages();
            
            randomImages.forEach((imgSrc, index) => {
                const div = document.createElement('div');
                div.className = 'testimonial-item';
                div.style.opacity = '0';
                div.style.transform = 'scale(0.9)';
                div.style.transition = 'all 0.6s ease';
                
                const img = document.createElement('img');
                img.src = photoUrl(imgSrc, 'thumb');
                img.decoding = 'async';
                img.alt = 'قصة نجاح ' + (index + 1);
                img.loading = 'lazy';
                
                div.appendChild(img);
                grid.appendChild(div);
                
                // Fade in with delay
                setTimeout(() => {
                    div.style.opacity = '1';
                    div.style.transform = 'scale(1)';
                }, 50 + (index * 100));
            });
            
        }, 400);
    }
    
    siteContent.then(({ stories }) => {
        allImages = shown(stories).map(photo => photo.src);
        displayImages();
        // Auto refresh every 10 seconds
        setInterval(displayImages, 10000);
    });
    
})();
