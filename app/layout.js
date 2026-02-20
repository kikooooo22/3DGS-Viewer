import "./globals.css";

export const metadata = {
    title: "3DGS Viewer",
    description: "Web-based Gaussian Splatting Viewer",
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" suppressHydrationWarning>
            <body suppressHydrationWarning>
                {children}
            </body>
        </html>
    );
}
