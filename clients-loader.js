// Clients Logos Display - From Local Folder
(function() {
    'use strict';
    
    
    // Display logos
    function displayLogos(logos) {
        const grid = document.getElementById('clientsGallery');
        if (!grid) {
            console.log('Clients gallery not found');
            return;
        }
        
        grid.innerHTML = '';
        
        logos.forEach(({ src, name }, index) => {
            const img = document.createElement('img');
            img.src = photoUrl(src, 'thumb');
            img.decoding = 'async';
            img.alt = name || 'شعار عميل ' + (index + 1);
            img.className = 'client-logo';
            img.loading = 'lazy';
            
            grid.appendChild(img);
        });
        
    }
    
    siteContent.then(({ clients }) => displayLogos(shown(clients)));
    
})();
