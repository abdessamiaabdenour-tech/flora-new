/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
        "./components/**/*.{js,ts,jsx,tsx}",
        "./services/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            fontFamily: {
                serif: ['"Playfair Display"', 'serif'],
                sans: ['Inter', 'Inter Fallback', 'system-ui', 'Helvetica Neue', 'Helvetica', 'Arial', 'sans-serif'],
            },
            colors: {
                flora: {
                    50: '#F2F9F6',  // Mint White
                    100: '#E6F2ED', // Light Mint
                    200: '#BFDFD2', // Soft Green
                    300: '#99CCB8', // Sage
                    400: '#4D9E7F', // Medium Green
                    500: '#2D8A66', // Jungle Green
                    600: '#1D6B4F', // Darker Green
                    700: '#0E523A', // Forest Green
                    800: '#07422F', // Deep Forest
                    900: '#023E28', // Deep Emerald (Primary Logo BG)
                    950: '#012618', // Darkest Green
                },
                accent: {
                    50: '#FCF9F0',
                    100: '#F7F1DB',
                    200: '#EFE0B6',
                    300: '#E6CF90',
                    400: '#DEBF6B',
                    500: '#D4AF37', // Metallic Gold (Logo Accent)
                    600: '#AA8C2C',
                    700: '#806921',
                    800: '#554616',
                    900: '#2B230B',
                },
                gold: {
                    400: '#d4af37',
                    500: '#c5a028',
                }
            },
            keyframes: {
                slideIn: {
                    '0%': { transform: 'translateX(100%)' },
                    '100%': { transform: 'translateX(0)' },
                },
                slideInLeft: {
                    '0%': { transform: 'translateX(-100%)' },
                    '100%': { transform: 'translateX(0)' },
                },
                fadeIn: {
                    '0%': { opacity: '0' },
                    '100%': { opacity: '1' },
                },
                fadeInUp: {
                    '0%': { opacity: '0', transform: 'translateY(16px)' },
                    '100%': { opacity: '1', transform: 'translateY(0)' },
                },
                popIn: {
                    '0%': { opacity: '0', transform: 'scale(0.95)' },
                    '100%': { opacity: '1', transform: 'scale(1)' },
                },
                'cart-pop': {
                    '0%': { transform: 'scale(1)' },
                    '15%': { transform: 'scale(1.25) rotate(-10deg)' },
                    '30%': { transform: 'scale(1.25) rotate(10deg)' },
                    '45%': { transform: 'scale(1.25) rotate(-10deg)' },
                    '60%': { transform: 'scale(1.25) rotate(5deg)' },
                    '75%': { transform: 'scale(1.1)' },
                    '100%': { transform: 'scale(1) rotate(0deg)' },
                }
            },
            animation: {
                'slide-in': 'slideIn 0.3s ease-out forwards',
                'slide-in-left': 'slideInLeft 0.3s ease-out forwards',
                'fade-in': 'fadeIn 0.5s ease-out forwards',
                'fade-in-up': 'fadeInUp 0.4s ease-out forwards',
                'pop-in': 'popIn 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
                'cart-pop': 'cart-pop 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
            }
        }
    },
    plugins: [],
}
