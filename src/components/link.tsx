import NextLink from 'next/link';
import type { ComponentProps } from 'react';

/** كل صفحات الموقع تُبنى عند الطلب، فالتحميل المسبق لكل رابط ظاهر يرسل عشرات الطلبات ويبطئ ما ضغطه الزائر فعلًا. */
export default function Link({ prefetch = false, ...p }: ComponentProps<typeof NextLink>) { return <NextLink prefetch={prefetch} {...p} />; }
