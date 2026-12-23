#!/usr/bin/env node

/**
 * FlexPass Test Setup Script
 * Validates the development environment and runs basic checks
 */

const fs = require('fs');
const path = require('path');

console.log('🚀 FlexPass Development Environment Check\n');

// Check if all required files exist
const requiredFiles = [
  'package.json',
  'vite.config.ts',
  'tailwind.config.js',
  'tsconfig.json',
  'index.html',
  'src/App.tsx',
  'src/main.tsx',
  'contracts/FlexPass.sol'
];

console.log('📁 Checking required files...');
let allFilesExist = true;

requiredFiles.forEach(file => {
  const exists = fs.existsSync(path.join(__dirname, '..', file));
  console.log(`${exists ? '✅' : '❌'} ${file}`);
  if (!exists) allFilesExist = false;
});

// Check package.json dependencies
console.log('\n📦 Checking package.json...');
try {
  const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  
  const requiredDeps = [
    'react',
    'react-dom',
    'react-router-dom',
    'wagmi',
    'viem',
    '@coinbase/wallet-sdk',
    'tailwindcss',
    'lucide-react',
    'date-fns'
  ];
  
  const allDeps = { ...packageJson.dependencies, ...packageJson.devDependencies };
  
  requiredDeps.forEach(dep => {
    const exists = allDeps[dep];
    console.log(`${exists ? '✅' : '❌'} ${dep}${exists ? ` (${exists})` : ''}`);
  });
  
} catch (error) {
  console.log('❌ Error reading package.json:', error.message);
}

// Check TypeScript configuration
console.log('\n🔧 Checking TypeScript config...');
try {
  const tsconfig = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'tsconfig.json'), 'utf8'));
  console.log('✅ tsconfig.json is valid');
  
  if (tsconfig.compilerOptions && tsconfig.compilerOptions.baseUrl) {
    console.log('✅ Path aliases configured');
  }
} catch (error) {
  console.log('❌ TypeScript config error:', error.message);
}

// Check Tailwind configuration
console.log('\n🎨 Checking Tailwind config...');
try {
  const tailwindPath = path.join(__dirname, '..', 'tailwind.config.js');
  if (fs.existsSync(tailwindPath)) {
    console.log('✅ tailwind.config.js exists');
  } else {
    console.log('❌ tailwind.config.js missing');
  }
} catch (error) {
  console.log('❌ Tailwind config error:', error.message);
}

// Summary
console.log('\n📊 Summary:');
if (allFilesExist) {
  console.log('✅ All required files are present');
  console.log('🚀 Ready to run: npm install && npm run dev');
} else {
  console.log('❌ Some files are missing - check the setup');
}

console.log('\n🔗 Next Steps:');
console.log('1. Run: npm install');
console.log('2. Run: npm run dev');
console.log('3. Open: http://localhost:5173');
console.log('4. Deploy contract using DEPLOYMENT.md guide');
console.log('5. Update contract address in src/config/constants.ts');

console.log('\n✨ FlexPass is ready for development!');
