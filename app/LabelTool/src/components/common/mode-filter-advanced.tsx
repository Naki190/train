import { useState,useEffect } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Filter, Trash2 as Trash2Icon } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Checkbox } from '../ui/checkbox';
import { useSettingStore } from '../store/setting-store';
import { useAnnotationStore } from '../store/annotation-store';
import Swal from 'sweetalert2';

const ModeFilterAdvanced = () => {
    const [open, setOpen] = useState(false);
    const [checkAnnotation, setCheckAnnotation] = useState(false);  
    const {setCheckAnnotated,toolName, filters, setFilters,setCheckApplied, checkApplied} = useSettingStore();
    const {classNameList} = useAnnotationStore();
    const condition = ['AND','OR'];
    const [classList, setClassList] = useState<any[]>([]);
    const handleAddFilter = () => {
        if (filters.length < classList.length) {
        setFilters([...filters, { field: '', operator: '', value: '', condition: '' }]);
        }
    };
    const handleFilterChange = (index: number, key: string, value: string) => {
        const newFilters = [...filters];
        newFilters[index] = { ...newFilters[index], [key]: value };
        setFilters(newFilters);
    };
    const handleConditionChange = (index: number, value: string) => {
        const newFilters = [...filters];
        newFilters[index].condition = value;
        setFilters(newFilters);
    };

    const handleApplyFilter = () => {
        if (filters.some((filter) => filter.field === '' && !checkAnnotation)) {
            Swal.fire({
                title: "Error",
                text: "Please select class name",
                icon: "error",
                showConfirmButton: false,
                timer: 600,
              });
            return;
        }
        setOpen(false);
        if(checkAnnotation){
            setCheckAnnotated(true);
        }
        else{
            setCheckAnnotated(false);
            setCheckApplied(!checkApplied);
        }
    };
   
    const handleDeleteFilter = (index: number) => {
        setFilters(filters.filter((_, i) => i !== index));
    };
    const handleCheckAnnotation = () => {
        setFilters([{ field: '', operator: '', value: '' }]);
        setCheckAnnotation(!checkAnnotation);
    }
    useEffect(() => {
        setClassList(classNameList.slice(1,classNameList.length));
        
    }, [classNameList]);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="flex items-center gap-2">
                    <Filter className="h-4 w-4" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] p-6">
                <DialogHeader>
                    <DialogTitle className="text-2xl font-bold"></DialogTitle>
                </DialogHeader>
                <h3 className="font-semibold text-lg">Annotation Data 🚨 </h3>
                <div className="flex items-center space-x-2 p-3">
                    <Checkbox id="applyFilter" className="h-5 w-5" checked={checkAnnotation}  onClick={handleCheckAnnotation} />
                    <label
                        htmlFor="applyFilter"
                        className="text-sm font-medium text-gray-700 cursor-pointer select-none"
                    >
                        No Annotated
                    </label>
                </div>
                <h3 className="font-semibold text-lg">Class Anotation 🛟</h3>
                <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 ">

                    {filters.map((filter, index) => (
                        <div key={index} className="flex items-center space-x-2 p-2 bg-white ">
                            <div className={` ${toolName==='green' ? 'hidden' : ''} w-full `}>
                            <Select
                                value={filter.condition}
                                disabled={checkAnnotation}
                                onValueChange={(value) => handleConditionChange(index, value)}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Condition" />
                                </SelectTrigger>
                                <SelectContent>
                                    {condition.map((label) => (
                                        <SelectItem key={label} value={label}>
                                            {label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            </div>
                            <Select
                                value={filter.field}
                                disabled={checkAnnotation}
                                onValueChange={(value) => handleFilterChange(index, 'field', value)}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Select field" />
                                </SelectTrigger>
                                <SelectContent>
                                    {classList.map((label) => (
                                        <SelectItem key={label.id} value={label.label_name}>
                                            {label.label_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <div className={` ${toolName==='green' ? 'hidden' : ''} w-full `}>
                            <Select
                                value={filter.operator}
                                disabled={checkAnnotation}
                                onValueChange={(value) => handleFilterChange(index, 'operator', value)}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Select operator" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="equals">{ '=' }</SelectItem>
                                    <SelectItem  value="greater_than_or_equal">{'>='}</SelectItem>
                                    <SelectItem  value="less_than_or_equal">{'<='}</SelectItem>
                                </SelectContent>
                            </Select>
                            </div>
                            <Input
                                className={`flex-grow ${toolName==='green' ? 'hidden' : ''} `}
                                placeholder="Value"
                                disabled={checkAnnotation}
                                value={filter.value}
                                onChange={(e) => handleFilterChange(index, 'value', e.target.value)}
                            />
                            <Button
                                onClick={() => handleDeleteFilter(index)}
                                variant="outline"
                                disabled={checkAnnotation}
                                size="icon"
                                className="shrink-0 hover:bg-red-100 hover:text-red-600 transition-colors duration-200"
                            >
                                <Trash2Icon className="h-4 w-4" />
                            </Button>
                        </div>
                    ))}
                </div>
                <div className="flex justify-between mt-6 space-x-4">
                    <Button onClick={handleAddFilter} disabled={filters.length === classList.length}  className="w-full" variant="outline">Add Filter</Button>
                    <Button onClick={handleApplyFilter}  className="w-full">Apply Filters</Button>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ModeFilterAdvanced;
