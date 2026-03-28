/** @type {import('tailwindcss').Config} */
    module.exports = {
      darkMode: ["class"],
      content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
        "./App.tsx"
      ],
      theme: {
        extend: {
          colors: {
            border: 'hsl(var(--border))',
            input: 'hsl(var(--input))',
            ring: 'hsl(var(--ring))',
            background: 'hsl(var(--background))',
            foreground: 'hsl(var(--foreground))',
            primary: {
              DEFAULT: '#1E293B',
              foreground: '#F8FAFC'
            },
            secondary: {
              DEFAULT: '#F1F5F9',
              foreground: '#1E293B'
            },
            accent: {
              DEFAULT: '#6366F1',
              foreground: '#FFFFFF'
            }
          },
          fontFamily: {
            sans: ['Inter', 'sans-serif'],
            serif: ['Lora', 'serif'],
            mono: ['Space Mono', 'monospace']
          }
        }
      },
      plugins: [require("tailwindcss-animate")],
    };