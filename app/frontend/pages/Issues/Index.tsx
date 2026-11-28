import { Head } from '@inertiajs/react';

interface Props {
  title: string;
  projectName: string;
  message: string;
  classicLabel: string;
  classicUrl: string;
}

export default function IssuesIndex({ title, projectName, message, classicLabel, classicUrl }: Props) {
  return (
    <main id="content">
      <Head title={`${title} - ${projectName}`} />
      <div className="contextual"><a href={classicUrl}>{classicLabel}</a></div>
      <h2>{title} — {projectName}</h2>
      <p>{message}</p>
    </main>
  );
}
