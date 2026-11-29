
import { createContext, useContext, useState } from 'react'

const DecisionContext = createContext(null)

export function DecisionProvider({ children }) {

    const [decisions, setDecisions] = useState([])

    const [communities, setCommunities] = useState([])

    const [polls, setPolls] = useState([])

    const [selections, setSelections] = useState({})

    const [ballots, setBallots] = useState({})

    const [evaluations, setEvaluations] = useState({})

    const [criteria, setCriteria] = useState([
        'Cost',
        'Benefits',
        'Risk',
        'Time',
        'Convenience',
        'Performance',
        'Ease of Use',
        'Scalability',
    ])

    return (
        <DecisionContext.Provider
            value={{
                decisions,
                setDecisions,
                communities,
                setCommunities,
                polls,
                setPolls,
                selections,
                setSelections,
                ballots,
                setBallots,
                evaluations,
                setEvaluations,
                criteria,
                setCriteria,
            }}
        >
            {children}
        </DecisionContext.Provider>
    )
}

export function useDecisionContext() {
    const context = useContext(DecisionContext)

    if (!context) {
        throw new Error(
            'useDecisionContext must be used within DecisionProvider'
        )
    }

    return context
}
