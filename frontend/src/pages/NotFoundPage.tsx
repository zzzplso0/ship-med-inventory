import { ErrorView } from '../components/ErrorView';

export function NotFoundPage() {
    return <ErrorView status={404} />;
}