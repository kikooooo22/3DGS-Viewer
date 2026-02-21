import "./globals.css";

export const metadata = {
    title: "3DGS Viewer",
    description: "Web-based Gaussian Splatting Viewer",
};

import { AuthProvider } from '../components/Auth/AuthProvider';

export default function RootLayout({ children }) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body suppressHydrationWarning>
                <AuthProvider>
                    {children}
                </AuthProvider>
            </body>
        </html>
    );
}
