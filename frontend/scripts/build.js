const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');

console.log('========================================================');
console.log('🚀 Building & Verifying Frontend Static Bundle...');
console.log('========================================================');
console.log(`📁 Frontend Directory: ${PUBLIC_DIR}`);

// 1. Verify essential entry points exist
const requiredFiles = [
  path.join(PUBLIC_DIR, 'index.html'),
  path.join(PUBLIC_DIR, 'admin', 'index.html'),
  path.join(PUBLIC_DIR, 'js', 'api.service.js'),
  path.join(PUBLIC_DIR, 'js', 'renderers.js'),
  path.join(PUBLIC_DIR, 'js', 'app.js'),
  path.join(PUBLIC_DIR, 'admin', 'js', 'admin.service.js'),
  path.join(PUBLIC_DIR, 'admin', 'js', 'admin.ui.js'),
  path.join(PUBLIC_DIR, 'admin', 'js', 'admin.js')
];

let hasErrors = false;
for (const file of requiredFiles) {
  if (!fs.existsSync(file)) {
    console.error(`❌ Missing required frontend file: ${path.relative(ROOT_DIR, file)}`);
    hasErrors = true;
  }
}

if (hasErrors) {
  console.error('❌ Frontend build validation failed!');
  process.exit(1);
}

// 2. Ensure uploads directory exists in public
const uploadsDir = path.join(PUBLIC_DIR, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 2.5. Sync static route HTML files for /initiatives/:category so Nginx & static dev servers serve 200 OK
const initiativesTemplate = path.join(PUBLIC_DIR, 'initiatives', 'index.html');
if (fs.existsSync(initiativesTemplate)) {
  const categorySlugs = new Set(['education', 'health', 'sports', 'leadership', 'politics', 'initiative', 'initiatives']);
  const storePath = path.resolve(ROOT_DIR, '..', 'backend', 'data', 'data_store.json');
  if (fs.existsSync(storePath)) {
    try {
      const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      (store.initiativePillars || []).forEach(p => {
        const raw = String((p && p.link) || '').trim().toLowerCase();
        if (raw.startsWith('/initiatives/')) {
          const slug = raw.slice('/initiatives/'.length).replace(/\/index\.html$/i, '').replace(/\/+$/, '');
          if (/^[a-z0-9-]+$/i.test(slug)) categorySlugs.add(slug);
        }
      });
    } catch (e) {}
  }
  for (const slug of categorySlugs) {
    const destDir = path.join(PUBLIC_DIR, 'initiatives', slug);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    fs.copyFileSync(initiativesTemplate, path.join(destDir, 'index.html'));
  }
  console.log(`Synced ${categorySlugs.size} static category entry points under initiatives/.`);
}

// 3. Count public assets
const countFiles = (dir) => {
  let count = 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      count += countFiles(path.join(dir, entry.name));
    } else {
      count += 1;
    }
  }
  return count;
};

const totalFiles = countFiles(PUBLIC_DIR);

console.log(`✅ Verified ${totalFiles} static files and assets ready for Nginx serving.`);
console.log('✨ Frontend build completed successfully!');
