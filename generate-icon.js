const fs = require('fs');
const path = require('path');

// Check if canvas is installed
let canvas;
try {
    canvas = require('canvas');
} catch (e) {
    console.error('Error: canvas package is required. Installing...');
    console.error('Please run: npm install canvas');
    process.exit(1);
}

const { createCanvas } = canvas;

function generateAppIcon() {
    const size = 1024;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    // Black background
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, size, size);

    // Single green dollar sign in center
    ctx.fillStyle = '#22c55e'; // bright green
    ctx.font = 'bold 400px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', size / 2, size / 2);

    // Save as PNG - save to both assets (for Expo) and iOS folder
    const buffer = canvas.toBuffer('image/png');

    // Save to assets folder for Expo
    const assetsDir = path.join(__dirname, 'assets');
    if (!fs.existsSync(assetsDir)) {
        fs.mkdirSync(assetsDir, { recursive: true });
    }
    const assetsPath = path.join(assetsDir, 'icon.png');
    fs.writeFileSync(assetsPath, buffer);
    console.log(`✓ App icon saved to assets: ${assetsPath}`);

    // Also save to iOS folder for direct iOS builds
    const iosPath = path.join(__dirname, 'ios', 'Stackd', 'Images.xcassets', 'AppIcon.appiconset', 'App-Icon-1024x1024@1x.png');
    fs.writeFileSync(iosPath, buffer);
    console.log(`✓ App icon saved to iOS: ${iosPath}`);

    console.log(`\n  Size: ${size}x${size}px`);
    console.log(`  Format: PNG`);
    console.log(`\n  Note: Run 'npx expo prebuild' to regenerate platform-specific icons from assets/icon.png`);
}

generateAppIcon();

