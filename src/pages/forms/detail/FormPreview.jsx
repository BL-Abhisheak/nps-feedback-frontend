/**
 * Read-only learner preview built from GET /forms/{id}/render.
 */
function PreviewQuestion({ question }) {
  const type = question.type

  return (
    <div className="form-preview-question">
      <div className="form-preview-label">
        {question.text}
        {question.required ? <span className="form-preview-required"> *</span> : null}
      </div>

      {type === 'EMAIL' ? (
        <input className="form-preview-input" placeholder="Your email" disabled />
      ) : null}

      {type === 'PARAGRAPH' || type === 'SHORT_TEXT' ? (
        <input className="form-preview-input" placeholder="Your answer" disabled />
      ) : null}

      {type === 'LINEAR_SCALE' && question.scaleConfig ? (
        <>
          <div className="form-preview-scale">
            {Array.from(
              { length: question.scaleConfig.max - question.scaleConfig.min + 1 },
              (_, index) => (
                <span key={index} className="form-preview-scale-cell">
                  {question.scaleConfig.min + index}
                </span>
              ),
            )}
          </div>
          <div className="form-preview-scale-labels">
            <span>{question.scaleConfig.minLabel}</span>
            <span>{question.scaleConfig.maxLabel}</span>
          </div>
        </>
      ) : null}

      {type === 'MCQ' || type === 'CHECKBOX' ? (
        <ul className="form-preview-options">
          {(question.options ?? []).map((option) => (
            <li key={option.optionId ?? option.label}>
              <input type={type === 'MCQ' ? 'radio' : 'checkbox'} disabled />{' '}
              {option.label}
            </li>
          ))}
        </ul>
      ) : null}

      {type === 'DROPDOWN' ? (
        <select className="form-preview-input" disabled>
          <option>Choose</option>
          {(question.options ?? []).map((option) => (
            <option key={option.optionId ?? option.label}>{option.label}</option>
          ))}
        </select>
      ) : null}

      {type === 'GRID' ? (
        <div className="form-preview-grid-wrap">
          <table className="form-preview-grid">
            <thead>
              <tr>
                <th />
                {(question.gridColumns ?? []).map((column) => (
                  <th key={column.optionId ?? column.label}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(question.gridRows ?? []).map((row) => (
                <tr key={row.optionId ?? row.label}>
                  <th scope="row">{row.label}</th>
                  {(question.gridColumns ?? []).map((column) => (
                    <td key={column.optionId ?? column.label}>
                      <input type="radio" disabled />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}

export function FormPreview({ render }) {
  return (
    <div className="form-preview">
      <div className="form-preview-header">
        <h3>{render.name}</h3>
        {render.description ? <p>{render.description}</p> : null}
        <small>* Required</small>
      </div>
      {(render.questions ?? []).map((question) => (
        <PreviewQuestion key={question.formQuestionId} question={question} />
      ))}
    </div>
  )
}
