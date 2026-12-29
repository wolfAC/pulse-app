import { CutButtonLink, CutChoice, CutScreen, CutTitle } from "@/components/layout/cut-screen";

export default function NotFound() {
  return (
    <CutScreen
      screen="welcome"
      tones={["cover", "blue"]}
      line={{ at: 1, from: 0 }}
      upper={<CutTitle data-cy="not-found-title">Nothing here</CutTitle>}
      lower={
        <CutChoice text="This address does not lead to a page.">
          <CutButtonLink href="/" data-cy="not-found-home">Go to Home</CutButtonLink>
        </CutChoice>
      }
    />
  );
}
