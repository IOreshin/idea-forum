import { useEffect } from 'react';

// Сообщает родительской странице высоту содержимого, чтобы iframe не имел внутреннего скролла.
// На стороне сайта:
//   window.addEventListener('message', e => {
//     if (e.data?.type === 'idea-forum:resize') iframe.style.height = e.data.height + 'px';
//   });
export function useEmbedResize() {
    useEffect(() => {
        if (window.parent === window) return;

        let last = 0;
        const send = () => {
            const height = Math.ceil(document.documentElement.scrollHeight);
            if (height === last) return;
            last = height;
            window.parent.postMessage({ type: 'idea-forum:resize', height }, '*');
        };

        const observer = new ResizeObserver(send);
        observer.observe(document.documentElement);
        observer.observe(document.body);
        send();
        return () => observer.disconnect();
    }, []);
}
