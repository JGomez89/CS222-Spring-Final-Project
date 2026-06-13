import InputBlock from '../shared/InputBlock.jsx';
import { useApp } from '../../context/AppContext.jsx';

export default function IdeaInput() {
  const { state, dispatch } = useApp();

  return (
    <InputBlock label="Research Idea" icon="ti-bulb" htmlFor="idea-input">
      <textarea
        id="idea-input"
        className="form-textarea"
        value={state.ideaInput}
        onChange={(e) => dispatch({ type: 'SET_IDEA_INPUT', payload: e.target.value })}
        placeholder="Describe your clinical research idea in free text…"
        rows={4}
      />
    </InputBlock>
  );
}
