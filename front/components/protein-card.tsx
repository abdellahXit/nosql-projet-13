import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"

interface Protein {
  _id: string
  entry_name?: string
  sequence?: string
  interpro_list?: string[]
  ec_numbers?: string[]
  go_numbers?: string[]
  protein_full_name?: string
  protein_recommended_name?: string
}

interface ProteinCardProps {
  protein: Protein
}

export function ProteinCard({ protein }: ProteinCardProps) {
  return (
    <Card className="hover:border-primary transition-colors">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-xl mb-1">{protein._id}</CardTitle>
            {protein.entry_name && <p className="text-sm text-muted-foreground font-mono">{protein.entry_name}</p>}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {protein.protein_recommended_name && (
          <div>
            <h4 className="text-sm font-semibold mb-1 text-foreground">Recommended Name</h4>
            <p className="text-sm text-foreground">{protein.protein_recommended_name}</p>
          </div>
        )}

        {protein.protein_full_name && (
          <div>
            <h4 className="text-sm font-semibold mb-1 text-foreground">Full Name</h4>
            <p className="text-sm text-foreground">{protein.protein_full_name}</p>
          </div>
        )}

        {protein.sequence && (
          <div>
            <h4 className="text-sm font-semibold mb-1 text-foreground">Sequence</h4>
            <div className="bg-muted p-3 rounded-md overflow-x-auto">
              <code className="text-xs font-mono text-foreground break-all">{protein.sequence}</code>
            </div>
          </div>
        )}

        {protein.ec_numbers && protein.ec_numbers.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-2 text-foreground">EC Numbers</h4>
            <div className="flex flex-wrap gap-2">
              {protein.ec_numbers.map((ec) => (
                <Badge key={ec} variant="secondary">
                  {ec}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {protein.go_numbers && protein.go_numbers.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-2 text-foreground">GO Numbers</h4>
            <div className="flex flex-wrap gap-2">
              {protein.go_numbers.map((go) => (
                <Badge key={go} variant="outline">
                  GO:{go}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {protein.interpro_list && protein.interpro_list.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold mb-2 text-foreground">InterPro</h4>
            <div className="flex flex-wrap gap-2">
              {protein.interpro_list.map((interpro) => (
                <Badge key={interpro} variant="outline" className="bg-accent">
                  {interpro}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
