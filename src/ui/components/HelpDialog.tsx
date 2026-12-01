import { useConfig } from '../../game/context';
import { buildHelp } from '../lib/help';
import { Button } from './Button';
import { Dialog } from './Overlay';
import './HelpDialog.css';

/** The rules of the game in plain words, reachable from every play screen so nobody has to restart to re-read them. */
export function HelpDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { config } = useConfig();
  const names = config.rules.major_powers.map(id => config.delegations.find(item => item.id === id)?.name ?? id);
  const help = buildHelp(config.rules, config.scenario.seats.length, names);
  return <Dialog open={open} onClose={onClose} size="lg" title="How this game works"
    footer={<Button variant="primary" onClick={onClose}>Back to the game</Button>}>
    <div className="help">
      <p className="help__summary">{help.summary}</p>
      {help.sections.map(section => <section key={section.id} className="help__section" aria-labelledby={'help-' + section.id}>
        <h3 className="help__title" id={'help-' + section.id}>{section.title}</h3>
        {section.ordered
          ? <ol className="help__list">{section.items.map(item => <li key={item}>{item}</li>)}</ol>
          : <ul className="help__list help__list--plain">{section.items.map(item => <li key={item}>{item}</li>)}</ul>}
      </section>)}
      <section className="help__section" aria-labelledby="help-terms">
        <h3 className="help__title" id="help-terms">Words used in the game</h3>
        <dl className="help__terms">
          {help.terms.map(item => <div key={item.term} className="help__term">
            <dt>{item.term}</dt>
            <dd>{item.meaning}</dd>
          </div>)}
        </dl>
      </section>
    </div>
  </Dialog>;
}
