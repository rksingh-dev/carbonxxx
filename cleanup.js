const fs = require('fs');
const path = require('path');

// Files to remove
const filesToRemove = [
  'api/balance/test.ts',
  'api/balance/get.ts', 
  'api/balance/simple.ts'
];

filesToRemove.forEach(file => {
  const fullPath = path.join(__dirname, file);
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      console.log(`Removed: ${file}`);
    } else {
      console.log(`File not found: ${file}`);
    }
  } catch (error) {
    console.error(`Error removing ${file}:`, error.message);
  }
});

console.log('Cleanup complete!');
